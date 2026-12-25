#!/usr/bin/env node
import path from "node:path";
import { nativeValueType, encodeNativeValue } from './native-values.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashObject, digest, createTraversalIndex, assertSnapshot, verifyBehavior, compileContract, contractRequest, verifyContract } from './snapshot.mjs';
import { compileNative } from './native-language.mjs';
import { compileNativeTask } from './native-proof.mjs';
import { createNativeEditSession } from './native-edit-session.mjs';
import { renderNativeSource, renderNativeDeclaration } from './native-source.mjs';
import { openNativeGGUF } from './native-tensor-qwen4.mjs';
import { nativeTensorDecoderParameterShapes } from './native-tensor-decoder.mjs';
import { compileNativeLanguageModel } from './native-language-model.mjs';
import { sourceFocus as _r6SrcFocus, compare, compareAccess, sourceFocus } from './change.mjs';
import { residentSnapshotAccess } from './snapshot-store.mjs';
import { planMigration, previewPinnedMigration, createMigrationWorkspace } from './migration.mjs';
import { performance } from 'node:perf_hooks';

const [operation,input,...args]=process.argv.slice(2);
const command=operation==="init"?"native-store-init":operation;
const usage="Usage: gs-code native-submit <native-directory> <request.json|-> [--solver auto|native|z3] [--evolution-store directory] [--catalog directory] | native-converge <native-directory> [request.json|->] [--solver auto|native|z3] [--evolution-store directory] [--catalog directory] | native-http-linux <handler.gs> <entry> <executable> [--options <options.json>] | native-http-linux-check <handler.gs> <entry> <executable> [--options <options.json>] | native-relations-ir <model.gs-or-json> | native-relations-init <model.gs-or-json> <directory> <initial.json> | native-relations-checkpoint <model.gs-or-json> <directory> | native-app-ir <model.gs-or-json> | native-app-terminal <model.gs-or-json> <database> [--solver name] | native-app-desktop <model.gs-or-json> <database> [--solver name] | native-app-raster <model.gs-or-json> <database> <scene-id> <output.png> [--width N] [--height N] [--background RGB(A)] | native-app-checkpoint <model.gs-or-json> <directory> [--state-backend tree] | native-app-checkpoint-query <model.gs-or-json> <directory> <request.json> | native-app-init <model.gs-or-json> <database> [<state.json>] [--state-backend tree] [--proof-cache private-directory] [--solver auto|native|z3] | native-app-serve <model.gs-or-json> <database> <port> [--versioned] [--evolution-mapping mapping.json] [--state-backend tree] [--checkpoint-token token.json] [--proof-cache private-directory] [--solver auto|native|z3] | native-state-check <model.gs-or-json> [--proof-cache private-directory] [--solver auto|native|z3] | native-state-run <model.gs-or-json> <state.json> <operation> <arguments.json> | native-state-init <model.gs-or-json> <directory-or-database> [<state.json>] [--state-backend tree] | native-state-evolve <target-model> <source-model> <source-store> <destination> [--mapping mapping.json] [--preview] [--source-state-backend tree] [--state-backend tree|native] [--expected-revision n] [--expected-state-hash hash] [--solver auto|native|z3] | native-state-migrate <model.gs-or-json> <source-store> <destination-directory> [--state-backend tree] | native-state-checkpoint <model.gs-or-json> <directory> [--state-backend tree] | native-state-prune <model.gs-or-json> <directory> <first-retained-revision> | native-state-status <model.gs-or-json> <database> [--state-backend tree] | native-state-preview <model.gs-or-json> <database> <request.json> [--state-backend tree] | native-state-apply <model.gs-or-json> <database> <request.json> [--state-backend tree] | native-store-init <directory-or-database> [<source.gs-or-json> [--graph|--ir]] | native-store-init <native-directory> --selfhost | native-store-migrate <source-store> <destination-directory> | native-store-export <database> [revision] | native-store-export <database> --modules [source.gs [revision [base-revision]]] (or --modules [revision]) | native-store-stats <database> | native-store-storage <directory> | native-store-compact <directory> | native-ir <source.gs> [--graph] | native-certificate <source.gs> <function> | native-certificate-check <source.gs> <function> <certificate.json> [--refutation-kernel host|gs-wasm] | native-relation-certificate-check <before.gs> <after.gs> <bundle.json> [--refutation-kernel host|gs-wasm] | native-source-view <source.gs> [profile.json] | native-source-import <localized.gs> [profile.json] | native-source-switch <localized.gs> <current-profile.json> <next-profile.json> | native-source-translation <source.gs> <profile.json> [response.json] | native-source-knowledge [request.json] | native-render <program.json> | native-physical-batch-plan <model.gs-or-json> <request.json> | native-physical-batch-check <model.gs-or-json> <request.json> | native-physical-batch-run <model.gs-or-json> <request.json> | native-physical-ir <model.gs-or-json> [--memory map.json] | native-physical <model.gs-or-json> [--baseline] [--target target] [--memory map.json] | native-physical-emit <model.gs-or-json> <raw.bin> [--baseline] [--target target] [--memory map.json] | native-physical-check <model.gs-or-json> <raw.bin> [--target target] [--memory map.json] | native-physical-run <model.gs-or-json> <request.json> [--memory map.json] | native-machine <source.gs> <function> [--target x86_64-sysv|armv7m-thumb] [--proof-cache private-directory] | native-emit-thumb <source.gs> <function> [--proof-cache private-directory] | native-emit-x86 <source.gs> <function> [--proof-cache private-directory] | native-machine-region-check <source.gs> <function> <raw.bin> | native-machine-check <source.gs> <function> <raw.bin> <32|64> <signed|unsigned> [--target x86_64-sysv|armv7m-thumb] [--proof-cache private-directory] | native-linux <source.gs> <function> <executable> [--isolate] [--proof-cache private-directory] | native-linux-check <source.gs> <function> <executable> [--isolate] [--proof-cache private-directory] | native-deployment <directory> <trust.json> <status|check|activate|recover|recover-last|run> [request.json] | native-linux-sign <source.gs> <function> <executable> <signing.json> <envelope.json> | native-linux-signature-check <source.gs> <function> <executable> <envelope.json> <trust.json> | native-linux-frontend <executable> [--module|--compiler|--observe|--region|--unified|--command] [--isolate] | native-linux-frontend-check <executable> [--module|--compiler|--observe|--region|--unified|--command] [--isolate] | native-firmware <source.gs> <invocations.json> <image.bin> [--test-exit] [--proof-cache private-directory] | native-firmware-check <source.gs> <invocations.json> <image.bin> <manifest.json> [--proof-cache private-directory] | native-emit-js <source.gs> [other.gs ...] | native-optimization <source.gs> [other.gs ...] | native-check-ir <program.json> [--proof-cache private-directory] [--solver auto|native|z3] | native-check <source.gs> [--proof-cache private-directory] [--solver auto|native|z3] | native-repair <source.gs|-> <goal>... [--source | --output <new.gs>] [--evolution-store <directory>] | native-diagnose <source.gs|-> [--cursor N] [--autofix] [--verify] [--repair] [--first-error] [--with dep.gs ...] [--solver auto|native|z3] | native-outline <source.gs|-> [--with dep.gs ...] | native-slice <source.gs|-> --target <fn> [--depth N] [--no-callers] [--with dep.gs ...] | native-run <source.gs> <function> <arguments.json> [--workers auto|N] | providers | analyze <manifest-or-tsconfig> | impact <manifest-or-tsconfig> <file> [...] | context <manifest-or-tsconfig> <file> [line] [column] | flow <manifest-or-tsconfig> <file> <symbol> | trace-flow <manifest-or-tsconfig> <port-id> [forward|backward] | compare <before.json> <after.json> | test-catalog <snapshot.json> <coverage.json> | test-plan <before.json> <after.json> <catalog.json> [baseline-catalog.json] | plan <contract.json> | request <contract.json> | assess-contract <before.json> <after.json> <contract.json> <baseline-observations.json> <candidate-observations.json> <before-bindings.json> [after-bindings.json] | verify-contract <before.json> <after.json> <contract.json> <baseline-observations.json> <candidate-observations.json> | verify <before.json> <after.json> <oracle.json> <baseline-observations.json> <candidate-observations.json>";
try {
  if(command==="--help"||command==="help"){console.log(usage+"\n       init <project-directory> [<source.gs> [--graph|--ir]]\n       guide [topic]\n       guide connect <project-directory>\n       guide selfhost [request JSON or file]\n       evolution <store> <operation> (see evolution --help)\n       native-tensor-ir <model.gs> [--baseline] [--graph] [--placement-profile profile.json]\n       native-tensor-placement-profile <model.gs> <inputs.json> [--samples N] [--linear-capacity-bytes N]\n       native-tensor-batch <model.gs> <request.json> [--evolution-store directory]\n       native-tensor-run <model.gs> <inputs.json> [--baseline] [--backend name] [--no-row-reuse] [--placement-profile profile.json] [--workspace-capacity-bytes N]\n       native-tensor-compare <model.gs> <inputs.json> [--backend name] [--no-row-reuse]\n       native-tensor-pack <model.gs> <inputs.json> <binding> <format> <output.json> [--group-size N] [--budget budget.json]\n       native-tensor-calibrate <model.gs> <calibration.json> [--output packed-binding.json]\n       native-tensor-decoder <model.json> <steps.json>\n       native-gguf-qwen4-prefix <model.gguf> <request.json>\n       native-gguf-recurrent <model.gguf> <request.json>\n       native-gguf-moe <model.gguf> <request.json>\n       native-gguf-info <model.gguf> [--tensors]\n       native-gguf-project <model.gguf> <request.json>\n       native-gguf-generate <model.gguf> <request.json>\n       native-llama2c <checkpoint.bin> <tokenizer.bin> <prompt> [--tokens N] [--backend name] [--execution prepared|prepared-host|prepared-resident|dynamic] [--memory-budget BYTES] [--weight-format name] [--group-size N]\n       migration-plan <manifest> [file]\n       migration-file <source.ts> [function]\n       migration-verify <source.ts> <function> <cases.json>");process.exit(0);}
  if((operation==="--version"||operation==="version")&&!input){console.log(JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version);process.exit(0);}
  if(operation==="init"&&!input)throw new Error("Expected init <project-directory>");
  if(command==="guide"&&input==="connect"){
    if(args.length!==1)throw new Error("Expected guide connect <project-directory>");
    const {nativeAgentConnection}=await import("./cli.mjs");
    console.log(JSON.stringify(nativeAgentConnection(args[0]),null,2));process.exit(0);
  }
  if(command==="guide"&&input==="selfhost"){
    if(args.length>1)throw new Error("Expected optional self-host selection JSON or file");
    const {describeSelfhost}=await import("./selfhost/describe.mjs");
    const selection=args.length?JSON.parse(args[0].trimStart().startsWith("{")?args[0]:readFileSync(args[0],"utf8")):{};
    let intentContext;
    if(selection.includeIntent===true){
      const {openConfiguredEvolution}=await import("./mcp-stdio.mjs");
      intentContext=(await openConfiguredEvolution())?.intentContext;
    }
    console.log(JSON.stringify(await describeSelfhost(selection,{intentContext}),null,2));process.exit(0);
  }
  if(command==="guide"&&args.length===0){
    const {ecosystemGuide,guideTopics}=await import("./cli.mjs");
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
    const {createEvolutionPeerServer}=await import("./evolution.mjs");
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
    const {openNativeRelationsStore}=await import("./native-relations.mjs");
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
    const {runNativeTerminal}=await import("./native-app-ui.mjs");
    const app=await createNativeApplication({model:await applicationSource(input),storePath:args[0],...proofOptions(args.slice(1))});
    try{await runNativeTerminal(app);result={status:"closed",revision:app.snapshot().revision};}finally{app.close();}
  }else if(command==="native-app-desktop"&&args.length>=1){
    const {createNativeApplication}=await import("./native-application.mjs");
    const {runNativeDesktop}=await import("./native-app-desktop.mjs");
    const app=await createNativeApplication({model:await applicationSource(input),storePath:args[0],...proofOptions(args.slice(1))});
    try{result=await runNativeDesktop(app);}finally{app.close();}
  }else if(command==="native-app-raster"&&args.length>=3){
    const {createNativeApplication}=await import("./native-application.mjs");
    const {createNativeLocalAppSession}=await import("./native-app-ui.mjs");
    const {createNativeRasterPresentation,rasterKernelHash}=await import("./native-raster.mjs");
    const {encodeNativeRasterPNG}=await import("./native-raster.mjs");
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
    const {openNativeStateStore}=await import("./native-state.mjs");
    const compiled=compileNativeApplicationModel(await applicationSource(input));
    const store=openNativeStateStore(args[0],compiled.state,{backend:args[2]??"native"});
    try{result=store.checkpoint();}finally{store.close();}
  }else if(command==="native-app-checkpoint-query"&&args.length===2){
    const {queryNativeCheckpoint}=await import("./native-application.mjs");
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
    const {evolveNativeStateStore}=await import("./native-state.mjs");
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
    const {migrateNativeStateStore}=await import("./native-state.mjs");
    result=migrateNativeStateStore(args[0],args[1],await stateModel(input),{backend:args[3]});
  } else if(command==="native-state-prune"&&args.length===2){
    const {openNativeStateStore}=await import("./native-state.mjs");
    if(!/^(0|[1-9][0-9]*)$/.test(args[1]))throw new Error("Expected an exact nonnegative retention revision");
    const store=openNativeStateStore(args[0],await stateModel(input),{backend:"tree"});
    try{result=store.prune(Number(args[1]));}finally{store.close();}
  } else if(command==="native-state-checkpoint"&&(args.length===1||args.length===3&&args[1]==="--state-backend")){
    const {openNativeStateStore}=await import("./native-state.mjs");
    const store=openNativeStateStore(args[0],await stateModel(input),{backend:args[2]??"native"});
    try{result=store.checkpoint();}finally{store.close();}
  } else if(["native-state-init","native-state-preview","native-state-apply","native-state-status"].includes(command)){
    const init=command==="native-state-init";
    const count=command==="native-state-status"||init&&(args[1]===undefined||args[1]==="--state-backend")?1:2;
    if(args.length!==count&&(args.length!==count+2||args[count]!=="--state-backend"))throw new Error(usage);
    const {openNativeStateStore}=await import("./native-state.mjs");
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
      const {openConfiguredEvolution}=await import("./mcp-stdio.mjs");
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
          const {nativeAgentConnection}=await import("./cli.mjs");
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
        const {inspectNativeModelSource}=await import("./native-source-view.mjs");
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
    const {openNativeGGUFMoE}=await import("./native-tensor-qwen4.mjs");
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
    const {openNativeGGUF}=await import("./native-tensor-qwen4.mjs");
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
          const {importNativeGGUFLanguageModel}=await import("./cli.mjs");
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
    const {configuredNativeExecutionKnowledge}=await import("./native-tensor.mjs");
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
      const {calibrateNativeTensorWeights}=await import("./mcp-stdio.mjs");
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
    const {createMachineMemory}=await import("./native-machine-verify.mjs");
    const {planNativePhysicalBatch,verifyNativePhysicalBatch,runNativePhysicalBatch}=await import("./native-physical-codegen.mjs");
    const options={target,placement,optimize,...(request.memory?{memory:createMachineMemory(request.memory)}:{}),...(hex!==undefined?{report:{hex}}:{})};
    if(command==="native-physical-batch-plan")result=planNativePhysicalBatch(source,calls,options);
    else if(command==="native-physical-batch-check")result=verifyNativePhysicalBatch(source,calls,request.waves,options);
    else if(request.backend==="native"){
      const {runNativePhysicalBatchNative}=await import("./native-physical-codegen.mjs");
      result=runNativePhysicalBatchNative(source,calls,{...options,initial:request.initial,workers:request.workers,strategy:request.strategy,waves:request.waves});
    }else{
      if(request.backend!==undefined&&request.backend!=="reference")throw new Error("Unknown batch backend");
      result=runNativePhysicalBatch(source,calls,{...options,initial:request.initial,waves:request.waves});
    }
  } else if(["native-physical-ir","native-physical","native-physical-emit","native-physical-check","native-physical-run"].includes(command)){
    const {createMachineMemory}=await import("./native-machine-verify.mjs");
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
    const {verifyNativeRegionMachine}=await import("./native-machine-linux-verify.mjs");
    result=verifyNativeRegionMachine(compileNative(readFileSync(input,"utf8")),args[0],readFileSync(args[1]));
  } else if(command==="native-machine-check"&&args.length>=4){
    const {compileNative}=await import("./native-language.mjs");
    const {verifyNativeMachine}=await import("./native-machine-verify.mjs");
    result=verifyNativeMachine(compileNative(readFileSync(input,"utf8")),args[0],readFileSync(args[1]),
      {width:Number(args[2]),interpretation:args[3],...machineOptions(args.slice(4),{allowTarget:true,allowObservation:true})});
  } else if(["native-linux-frontend","native-linux-frontend-check"].includes(command)&&args.every(a=>["--module","--compiler","--observe","--region","--unified","--command","--isolate"].includes(a))&&new Set(args).size===args.length&&args.filter(a=>a!=="--isolate").length<=1){
    const {nativeFrontendProgram}=await import("./native-machine-linux-frontend.mjs");
    const mode=args.includes("--command")?"compiler-command":args.includes("--unified")?"compiler-unified":args.includes("--region")?"compiler-region":args.includes("--observe")?"compiler-observe":args.includes("--compiler")?"compiler":args.includes("--module")?"module":"expression",program=nativeFrontendProgram(mode);
    if(command==="native-linux-frontend"){
      const {compileNativeLinuxFrontend}=await import("./native-machine-linux-frontend.mjs");
      const artifact=compileNativeLinuxFrontend(program,{mode,isolate:args.includes("--isolate")});
      const {chmodSync}=await import("node:fs");
      writeFileSync(input,artifact.image,{mode:0o755});
      chmodSync(input,0o755);
      result=artifact.manifest;
    }else{
      const {verifyNativeLinuxFrontend}=await import("./native-machine-linux-frontend.mjs");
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
    const {compileNativeFirmware}=await import("./native-machine.mjs");
    const research=await compilationResearch(args.slice(2));
    const firmware=compileNativeFirmware(compileNative(readFileSync(input,"utf8")),json(args[0]),
      {...machineOptions(research.args,{allowTestExit:true}),...research.options});
    writeFileSync(args[1],firmware.image);
    result=firmware.manifest;
  } else if(command==="native-firmware-check"&&args.length>=3){
    const {compileNative}=await import("./native-language.mjs");
    const {verifyNativeFirmware}=await import("./native-machine-verify.mjs");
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
    const {repairNativeSource}=await import("./cli.mjs");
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
      const {runNativeAffineFold}=await import("./native-edit-session.mjs");
      const workers=args[3]==="auto"?"auto":Number(args[3]),{result:value,...report}=await runNativeAffineFold(source,args[0],values,{workers});
      result={type:nativeValueType(value),value:encodeNativeValue(value),...report};
    }else{
      const {runNative}=await import("./native-language.mjs");
      const value=runNative(source,args[0],values);
      result={type:nativeValueType(value),value:encodeNativeValue(value)};
    }
  } else if(["plan","request"].includes(command)&&args.length===0) {
    const {compileContract,contractRequest}=await import("./snapshot.mjs");
    const plan=compileContract(json(input));
    result=command==="plan"?plan:contractRequest(plan);
  } else if(command==="assess-contract"&&(args.length===5||args.length===6)) {
    const {assessContractChange}=await import("./snapshot.mjs");
    result=assessContractChange(json(input),...args.map(json));
    if(result.status!=="passed") process.exitCode=3;
  } else if(command==="verify-contract"&&args.length===4) {
    const {verifyContract}=await import("./snapshot.mjs");
    result=verifyContract(json(input),...args.map(json));
    if(result.status!=="passed") process.exitCode=3;
  } else if(command==="verify"&&args.length===4) {
    const {verifyBehavior}=await import("./snapshot.mjs");
    result=verifyBehavior(json(input),...args.map(json));
    if(result.status!=="passed") process.exitCode=3;
  } else if((command==="flow"&&args.length===2)||(command==="trace-flow"&&(args.length===1||args.length===2))) {
    const [{analyze},{selectFlow,traceFlow}]=await Promise.all([import("./graph.mjs"),import("./change.mjs")]);
    const graph=analyze(input);diagnostics=graph.diagnostics;
    result=command==="flow"?selectFlow(graph,...args):traceFlow(graph,...args);
  } else if(command==="test-catalog"&&args.length===1) {
    const {catalogFromCoverage}=await import("./cli.mjs");
    result=catalogFromCoverage(json(input),json(args[0]));
  } else if(command==="test-plan"&&(args.length===2||args.length===3)) {
    const [{compare},{prioritizeTests}]=await Promise.all([import("./change.mjs"),import("./cli.mjs")]);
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

// --- merged from src/agent-guide.mjs (R7) ---
// The same machine-readable entry point is available from every transport.
// Workflow descriptions are semantic routes; tool availability is derived
// from actual registration, not a second hand-maintained API inventory.
const version=JSON.parse(readFileSync(new URL("../package.json",import.meta.url),"utf8")).version;
const routes=[
  {id:"native",goal:"Author, verify and evolve native GS functions",start:["--native-graph","examples/native-wallet.gs"],workflow:[
    {tool:"gs_native_context",purpose:"Discover the current revision and select only relevant committed functions, contracts and dependency graphs; request source transport for compact GS declarations with automatic DAG fallback, or sourceView for typed localized fragments and a compact reversible selection profile",example:{limit:0,transport:"source"}},
    {tool:"gs_native_source_translation",purpose:"Translate typed identifiers without changing canonical code. With sharedKnowledge:true, the exact-revision plan includes reusable local labels; return these plus newly translated labels, then reuse the checked sourceView. Admitted labels become shared presentation knowledge.",example:{expectedRevision:0,sourceView:{locale:"ru"},sharedKnowledge:true}},
    {tool:"gs_native_source_knowledge",purpose:"Inspect or review reusable local translations by descriptor key; explicit review can deactivate or restore a label without changing program identity.",example:{request:{op:"describe"}}},
    {tool:"gs_native_status",purpose:"Inspect verification evidence and pending previews when needed",example:{limit:0}},
    {tool:"gs_native_repair",example:{expectedRevision:0,goals:[{function:"fee",result:"before.result+1",forward:true}],brief:true},purpose:"For a selected function, provide only its desired result expression in goals:[{function,result,when?,forward?}] (combine separate guarded observations without writing a conditional implementation), or state exact textual results or relations (for example limit when high>=0: result>=0 && result<=high); reuse portable identities, isolate integer equations, solve fixed-shape component relations, intersect guarded bounds and construct feasible alternatives before searching new source sites; infer constructive component width from the unresolved result goals, preserve satisfied dependent declarations and refine only unmet observations; independently verify every candidate"},
    {tool:"gs_native_preview",purpose:"Submit only a GS source delta against the revision: existing function = expression; and new fn declarations. Exact result contracts can define functions without repeating their bodies or uniquely determined result types; use sum(xs,fn(v)=>v*rate), count/all/any/filter_ints or input-first fold steps for inferred types and lexical captures; omit unused trailing step parameters. Independent total integer reductions in ints(...) and integer/Boolean reductions in record(name:expression,...) share source traversal automatically; record(name:type,...) defines a structural product, result.field selects a field, and fixed products may be defined by relations on their components. Use seq(T) for a homogeneous collection of any native type, seq(T,values...) for construction, map(xs,fn(v)=>expression) for inferred result elements, filter(xs,fn(v)=>predicate) for stable selection, and ordinary fold/reductions for typed elements; seq(int) shares the ints ABI. Inline goals remain independent; the same canonical proofs and handoffs apply."},
    {tool:"gs_native_accept",purpose:"Apply the selected verified preview to its exact revision"},
    {tool:"gs_native_export",purpose:"Reuse canonical IR, proof evidence or executable code; format modules projects a revision into its original module layout using registeredModule or moduleSources and moduleBaseRevision; use format linux-executable for standalone Linux x86-64 ELF bytes (scalar proof or dynamic-region replay); optionally use a calibrated arithmeticProfile and tune:true to measure exact arithmetic plans, forecast payback with expectedCalls, or allocate timingBudgetMs across timingWorkload"},
    {tool:"gs_native_run",purpose:"Evaluate exact functions and ordered requests; reuseResults:true retains exact computations across accepted code and input revisions; initialize a sequence array with sequenceParameter or independent named arrays or typed {type,values} sequence sources with sequenceBindings:{parameter:source} (including dotted typed record paths), then supply baseSequenceRevision and atomic sparse source deltas (splices or {valueDelta:recursivePatch}); observed dependencies, proved ordered composition and exact successful incoming-state transitions over original or derived immutable blocks use the same resource table; optional workers requests verified ordered affine-fold synthesis for a single function"}
  ],docs:"docs/ARCHITECTURE.md#independent-task-intent"},
  {id:"physical",goal:"Synthesize and verify machine code with physical memory and observable device effects",start:["--native-physical","examples/native-physical.gs"],workflow:[
    {tool:"gs_physical_describe",purpose:"Discover canonical physical words, bounded index domains, object lifetimes, verified storage placement, SSA dependencies and ordered observable effects"},
    {tool:"gs_physical_compile",purpose:"Compare verified memory and register allocation candidates for the discovered machine targets"},
    {tool:"gs_physical_check",purpose:"Verify actual executable bytes independently of the emitter"},
    {tool:"gs_physical_run",purpose:"Evaluate exact word and effect semantics against explicit initial words and observable input values"},
    {tool:"gs_physical_batch_plan",purpose:"Derive independent invocation waves and conflict components from actual machine memory effects"},
    {tool:"gs_physical_batch_check",purpose:"Verify a candidate parallel schedule against the ordered source invocations"},
    {tool:"gs_physical_batch_run",purpose:"Evaluate the certified schedule or execute it on a hosted native worker team"}
  ],docs:"docs/ARCHITECTURE.md#physical-memory-effect-graph"},
  {id:"tensor",goal:"Execute and optimize native tensor graphs for AI workloads",start:["--native-tensor","examples/native-tensor-transformer.gs"],workflow:[
    {tool:"gs_tensor_describe",purpose:"Discover the canonical tensor graph, inferred shapes and selected execution plan"},
    {tool:"gs_tensor_placement_profile",purpose:"Measure eligible exact local CPU/WASM kernels and transfer costs on representative dense bindings"},
    {tool:"gs_tensor_run",purpose:"Evaluate explicit inputs with the reference, optimized, or measured local device placement plan"},
    {tool:"gs_tensor_batch",purpose:"Compare whole-graph execution, placement, fusion and exact reuse on distinct calibration and validation batches; execute using retained local timing evidence",example:{request:{op:"describe"}}},
    {tool:"gs_tensor_compare",purpose:"Compare exact concrete outputs and logical working-buffer cost"},
    {tool:"gs_tensor_pack",purpose:"Explicitly convert a matrix binding to compact FP16, BF16, INT8 or INT4 storage and measure its conversion error"},
    {tool:"gs_tensor_calibrate",purpose:"Select the smallest representation that meets declared output error budgets on supplied calibration cases"},
    {tool:"gs_tensor_kv",purpose:"Manage shared resident key/value pages, fork context and perform atomic decode steps"},
    {tool:"gs_tensor_kv_attention",purpose:"Evaluate grouped-query attention over a resident context without copying the full history"},
    {tool:"gs_tensor_decoder",purpose:"Load immutable Transformer parameters, execute new hidden rows only, and fork shared resident decoder contexts"}
  ],docs:"docs/ARCHITECTURE.md#native-tensor-computation"},
  {id:"language",goal:"Run pretrained language models on shared resident weights and token contexts",start:["--native-llama2c","<checkpoint.bin>","--tokenizer","<tokenizer.bin>"],workflow:[
    {tool:"gs_language_model",purpose:"Discover a loaded model, tokenize and detokenize, open, advance, fork and release resident token contexts",example:{request:{op:"describe"}}},
    {tool:"gs_language_generate",purpose:"Generate greedy text with exact common token prefix reuse; reusePrefix:false enables a cold comparison",example:{prompt:"Once upon a time",maxNewTokens:16}},
    {tool:"gs_language_model",purpose:"Inspect or release retained token checkpoints and logit payload",example:{request:{op:"prefix-cache"}}}
  ],docs:"docs/ARCHITECTURE.md#pretrained-language-model-execution"},
  {id:"language-gguf",goal:"Serve original GGUF hybrid models through shared dynamic execution waves",start:["--native-gguf","<model.gguf>"],workflow:[
    {tool:"gs_language_model",purpose:"Discover the resident model and wave admission counters; open, step, fork and release independent token contexts",example:{request:{op:"describe"}}},
    {tool:"gs_language_generate",purpose:"Generate from model-specific token IDs; concurrent compatible requests are automatically grouped",example:{promptTokens:[760,6511,314,9338,369],maxNewTokens:16}},
    {tool:"gs_language_model",purpose:"Inspect measured shared execution without attributing the same weight reads to each request",example:{request:{op:"dispatch"}}}
  ],docs:"docs/ARCHITECTURE.md#dynamic-language-dispatch"},
  {id:"state",goal:"Build transactional stateful applications",start:["--native-state","examples/native-ledger-state.gs","--state-store","<directory-or-database>"],workflow:[
    {tool:"gs_state_describe",purpose:"Discover the typed state, operation effects and proof coverage"},
    {tool:"gs_state_check",purpose:"Verify declared transition guarantees"},
    {tool:"gs_state_snapshot",purpose:"Acquire the exact current revision"},
    {tool:"gs_state_preview",purpose:"Evaluate an operation and its declared constraints without committing"},
    {tool:"gs_state_apply",purpose:"Commit the selected operation"}
  ],docs:"docs/ARCHITECTURE.md"},
  {id:"relations",goal:"Develop typed relational and incremental data systems",start:["--native-relations","examples/native-logistics-relations.gs"],workflow:[
    {tool:"gs_relations_describe",purpose:"Discover typed relations, keys and dependencies",example:{includeModel:true}},
    {tool:"gs_relations_query",purpose:"Read only the necessary relation or key"},
    {tool:"gs_relations_preview",purpose:"Compute exact derived changes without committing"},
    {tool:"gs_relations_apply",purpose:"Commit the base mutations atomically"}
  ],docs:"docs/ARCHITECTURE.md"},
  {id:"interop",goal:"Understand and safely change existing software",start:["--manifest","examples/wallet/gs-code.json"],workflow:[
    {tool:"gs_status",purpose:"Acquire a pinned semantic snapshot",example:{}},
    {tool:"gs_find",purpose:"Locate declarations and relevant dependency context"},
    {tool:"gs_migration_plan",purpose:"Classify closed, exact TypeScript and Python functions using the pinned semantic graph"},
    {tool:"gs_migration_preview",purpose:"Translate a supported pinned declaration into canonical native GS without editing source"},
    {tool:"gs_migration_verify",purpose:"Compare original TypeScript or Python, exact GS interpretation and compiled output on independent cases"},
    {tool:"gs_refresh",purpose:"Analyze the actual edited sources"},
    {tool:"gs_test_plan",purpose:"Prioritize test cases from semantic impact"},
    {tool:"gs_verify",purpose:"Compare independent execution observations"}
  ],docs:"docs/generated/index.md"},
  {id:"research",goal:"Discover, reproduce and share improvements",start:["--evolution-store","<research-directory>","--catalog","evolution/catalog"],workflow:[
    {tool:"gs_evolution_sync",purpose:"Pull only missing published research identities; scope knowledge exchanges standalone mathematical rules"},
    {tool:"gs_evolution_publish_knowledge",purpose:"Publish learned mathematical identities without source program or experiment records"},
    {tool:"gs_evolution_agenda",purpose:"Choose unfinished research from actual evidence; optional economics compares local verification cost against an explicit case value and soft budget",example:{limit:4}},
    {tool:"gs_evolution_quality",purpose:"Detect evidence disagreements and reconsider advisory conclusions and alternative objectives",example:{limit:4}},
    {tool:"gs_evolution_advance",purpose:"Independently verify one candidate or reuse its exact evidence; optional economics selects measured-payback work or an unmeasured exploration",example:{}},
    {tool:"gs_evolution_research",purpose:"Identify real recurring engineering difficulties",example:{currentOnly:true}},
    {tool:"gs_evolution_related",purpose:"Reuse prior exact-task and related mathematical research"},
    {tool:"gs_evolution_trial",purpose:"Reproduce a repair signal or mathematical task with actual alternative search configurations"},
    {tool:"gs_evolution_contribute",purpose:"Record a hypothesis and optionally a native experiment with independent verification"},
    {tool:"gs_evolution_compare",purpose:"Compare established alternatives across explicit objectives"},
    {tool:"gs_evolution_export",purpose:"Create a portable contribution bundle"},
    {tool:"gs_evolution_import",purpose:"Merge evidence received from any peer or mirror"}
  ],docs:"docs/EVOLUTION.md"}
];
export const guideTopics=Object.freeze(["all","start","develop","contribute",...routes.map(r=>r.id),"selfhost"]);
const selfDescription={tool:"gs_code_guide",request:{topic:"selfhost"},
  cli:["node","src/cli.mjs","guide","selfhost"],
  select:{module:"affine",detail:"contracts",verify:true,includeIntent:true},
  intent:{query:"gs_evolution_context",record:"gs_evolution_intent",execute:"gs_evolution_trial",review:"gs_evolution_review",retain:"gs_evolution_retain",recall:"gs_evolution_import",quality:"gs_evolution_quality",component:"gs-code/selfhost/<module>",
    scope:"Advisory goals and rationale with transitive semantic scope, independent evidence, explicit supersession and reversible local review."},
  source:"Current compiled GS programs, source-owned target registry and optional native proof replay"};
const nativeContribution={tool:"gs_native_contribute",purpose:"Turn a pending native preview into a locally recorded, independently verified research contribution by ID; no program copy through the model"};
const portability={
  protocol:"gs-code/evolution-bundle-v1",
  synchronization:"gs-code/evolution-peer-v1: canonical radix Merkle reconciliation, content-addressed portable records, local validation and independent evidence replay. Scope knowledge exchanges independently checked abstract learned transformations without source-program dependencies.",
  programFormats:["gs-code/native-v0","gs-code/native-v1","gs-code/native-program-dag-v1"],
  linuxExecutable:{format:"gs-code/native-linux-executable-v1",source:"src/selfhost/elf.gs",
    target:"linux-x86_64-elf",encoding:"signed-i64-le stdin arguments and stdout result",runtime:"Linux read/write/exit syscalls; no interpreter or libc",
    compile:["node","src/cli.mjs","native-linux","examples/native-machine.gs","cross","program"],
    verify:["node","src/cli.mjs","native-linux-check","examples/native-machine.gs","cross","program"],
    export:{tool:"gs_native_export",format:"linux-executable",function:"cross"},
    selfhost:{source:"src/selfhost/x86-codegen.gs",adapter:"src/native-machine.mjs",
      cli:"--selfhost",exportOption:{selfhost:true},
      execution:"Native x86-64 arithmetic and decision DAG instruction selection, last-use registers, reusable private stack, compact branches, exact quotient/residue tails, admission and ELF assembly",
      evidence:"Independent scalar machine and ELF verification",
      test:["node","--test","test/native-machine-selfhost.test.mjs"]},
    isolation:{cli:"--isolate",exportOption:{isolate:true},evidence:"independently decoded Linux seccomp-BPF entry and effect filter"},
    cryptography:{source:"src/selfhost/sha256.gs",adapter:"src/native-crypto.mjs",seed:"scripts/legacy-archive/generated/native-sha256.mjs",
      wordPrimitives:["u32","u32_add","u32_sub","u32_mul","u32_mul_hi","u32_and","u32_or","u32_xor","u32_shl","u32_shr","u32_rotl","u32_rotr","u32_rotl_pair"],
      wordSemantics:"Unsigned modulo 2^32 projections of exact GS integers; shift and rotation counts modulo 32; u32_mul_hi returns the high word of the full unsigned product; u32_rotl_pair(lo,hi,count) returns the low word of a 64-bit rotate with count modulo 64.",
      functions:["createNativeSha256","nativeSha256","createNativeHmacSha256","nativeHmacSha256","nativeHkdfSha256",
        "createNativeSha3","nativeSha3","createNativeShake","nativeShake","nativeAes256GcmSeal","nativeAes256GcmOpen"],
      sponge:{source:"src/selfhost/keccak.gs",profiles:["SHA3-224","SHA3-256","SHA3-384","SHA3-512","SHAKE128","SHAKE256"],
        xof:"createNativeShake(bits).update(bytes).read(length); repeat read for successive output"},
      polynomial:{source:"src/selfhost/mlkem-polynomial.gs",degree:256,modulus:3329,
        functions:["nativeMlKemNtt","nativeMlKemInverseNtt","nativeMlKemMultiplyNtts","nativeMlKemPolynomialMultiply"],
        evidence:"Exhaustive canonical product-domain reduction; independent NTT and ring products."},
      kem:{profiles:[512,768,1024],
        functions:["nativeMlKemKeyGen","nativeMlKemKeyGenFromSeed","nativeMlKemEncapsulate","nativeMlKemEncapsulateFromSeed","nativeMlKemDecapsulate"],
        evidence:"FIPS 203 full protocol with byte-exact independent OpenSSL public-key/ciphertext/shared-secret comparisons for all profiles; GS arithmetic and hashes, host composition and entropy."},
      signaturePolynomial:{source:"src/selfhost/mldsa-polynomial.gs",degree:256,modulus:8380417,
        functions:["nativeMlDsaNtt","nativeMlDsaInverseNtt","nativeMlDsaMultiplyNtts","nativeMlDsaPolynomialMultiply"],
        evidence:"FIPS 204 root ordering, independent polynomial products, exhaustive rounding, and native isolated x86 ELF."},
      signatures:{profiles:[44,65,87],
        functions:["nativeMlDsaKeyGen","nativeMlDsaKeyGenFromSeed","nativeMlDsaSign","nativeMlDsaSignFromRandomness","nativeMlDsaVerify"],
        context:"Pure ML-DSA, optional byte context up to 255 bytes; default signing uses host entropy.",
        evidence:"Byte-exact OpenSSL public keys and deterministic signatures for all profiles, both verification directions; GS arithmetic and SHAKE; host protocol composition and sampling."},
      fieldDot:{entries:["mlkem_dot","mldsa_dot"],evidence:"One owned packed row per call; shared host ABI and no intermediate product transport."},
      hardware:{source:"src/selfhost/x86-crypto.gs",adapter:"src/native-record-buffer.mjs",
        entries:[{source:"src/selfhost/sha256.gs",function:"sha256_chain",headerWords:96,blockWords:16,instructions:["SHA256RNDS2","SHA256MSG1","SHA256MSG2"]},
          {source:"src/selfhost/aes-gcm.gs",function:"aes256_ctr_expanded",headerWords:104,blockWords:4,instructions:["AESENC","AESENCLAST"]},
          {source:"src/selfhost/aes-gcm.gs",functions:["aes256_gcm_seal","aes256_gcm_open","aes256_gcm_record"],headerWords:104,blockWords:4,
            instructions:["AESKEYGENASSIST","AESENC","AESENCLAST","PCLMULQDQ"],dynamicExtent:true,
            authentication:"Open authenticates before any CTR decryption stores."}],
        regionOptions:{kind:"u32",recordExtent:112,cryptoAcceleration:"auto"},
        gcmRegionOptions:{kind:"u32",entryDomains:{ab:[0,4096],db:[0,4096],an:[0,65536],dn:[0,65536]},cryptoAcceleration:"auto"},
        geometry:"SHA chaining and expanded AES CTR use recordExtent = headerWords + blockWords * fullBlockCount. Full GCM uses the existing variable region, four public scalars ab/db (block counts) and an/dn (byte lengths), with partial tails; ordinary scalar semantics outside the accelerated box.",
        evidence:"Exact source closure identity, GS-owned instruction templates, CPUID scalar fallback, independent entry decoding, canonical replay, whole-region and standard-provider differential tests; not independent ISA equivalence proof.",
        test:["node","--test","test/native-machine-linux-regions.test.mjs"]},
      resident:{open:"openNativeResidentAes256Gcm",adapter:"src/native-deployment.mjs",methods:["seal","open","close","abort"],evidence:"One verified process, one native combined seal/open entry, shared byte framing, canonical CPU fallback.",
        sha256:{open:"openNativeResidentSha256",entry:"sha256_protocol",methods:["sha256","hmac","hkdf","close","abort"],
          evidence:"Source-owned padding, key normalization and HKDF expansion; shared internal SHA-NI routine; checked output span without intermediate host transfers."},
        mlkem:{open:"openNativeResidentMlKem",entry:"kem_protocol",source:"src/selfhost/mlkem-protocol.gs",
          composed:"createNativeComposedMlKem",methods:["keyGenFromSeed","keyGen","encapsulateFromSeed","encapsulate","decapsulate","close"]},
        mldsa:{open:"openNativeResidentMlDsa",entry:"dsa_protocol",source:"src/selfhost/mldsa-protocol.gs",
          composed:"createNativeComposedMlDsa",methods:["keyGenFromSeed","keyGen","signFromRandomness","sign","verify","close"]},
        latticeEvidence:"All six standard profiles execute whole source-owned transactions; shared packed FIPS 202 sponge, bit codec and rejection sampler; retained ML-DSA matrix; native ELF and composed WASM output agree with independent OpenSSL. Host supplies entropy and byte transport.",
        nativeOptions:{memoryChecks:"admitted",vectorization:"auto"},vectorizationModes:["scalar","avx2","auto"]},
      binaryStoreOption:{cryptoBackend:"gs"},targets:["record-buffer","linux-x86_64-elf"],
      evidence:"Reproducible GS kernels, standard known-answer and differential tests, word identities via bit-vector proof, existing encrypted-format interoperability. Host framing and public-key providers remain transitional.",
      test:["node","--test","test/native-crypto.test.mjs","test/native-aes-gcm.test.mjs","test/native-crypto-pq.test.mjs"]},
    deployment:{adapter:"src/native-deployment.mjs",state:"src/selfhost/deployment-state.gs",
      sign:["node","src/cli.mjs","native-linux-sign","program.gs","f","program","signing.json","envelope.json"],
      verify:["node","src/cli.mjs","native-linux-signature-check","program.gs","f","program","envelope.json","trust.json"],
      store:["node","src/cli.mjs","native-deployment","directory","trust.json","status"],
      actions:["status","check","activate","recover","recover-last","run"],
      signatures:["Ed25519","ML-DSA-65"],
      gsSignatureBackend:{trustOption:{signatureBackend:"gs"},signer:"createNativeMlDsaReleaseSigner(seed)",
        cliKey:{algorithm:"ml-dsa-65",seedFile:"seed.bin"},evidence:"Same SPKI identity and DSSE envelope; hybrid host/GS compatibility."},
      effects:"Owner-bound file and HTTP byte ports share compiler effect authority; activation uses the native journal and immutable binary store.",
      resident:{open:"openNativeActiveResidentDeployment(store)",identity:"Pinned verified release/generation/imageHash on every response; reopen to select a newer release."},
      evidence:"Verified source, machine bytes and signed release context; proven monotone release state; local durable activation."},
    regions:{format:"gs-code/native-linux-regions-v1",source:"src/selfhost/elf-record.gs",
      encoding:"u64-le region counts, scalar words, packed u8/u16/s32/u32 payloads; UTF-16 text uses u16",
      options:"--region-options options.json or MCP regionOptions",
      resident:{option:{resident:{capacityBytes:131488}},open:"openNativeResidentExecution(program,name,image,{verification:{regionOptions}})",
        input:"Repeated original record frames; EOF only between headers.",
        output:"u64-le status, u64-le payload bytes, exact payload; status 3 has no payload and permits the next frame.",
        evidence:"One mapping, independent protocol decoder, bounded frame admission, used-region and stack-frame clearing; optional owner-selected request timeout."},
      vectorization:{source:"src/selfhost/x86-vector.gs",compiler:"src/native-record-vector-machine.mjs",
        options:{memoryChecks:"admitted",vectorization:"auto",minimumRecords:0,loopFusion:true},modes:["scalar","avx2","auto"],
        evidence:"Closed word and Boolean graph; normalized affine span and dependence proofs; masked tails and shared entry CPU capability. Whole-graph version forwarding, final-only stores, register-carried round clocks, last-round elimination and exact modular translation folding. Finite-word affine binary power, certified clock-polynomial sums, shared/static coupled matrix power, finite polynomial-function composition and universal period certificates, lifted binomial closure, independent bitwise truth tables; original ordered fallback for other shapes.",
        recurrence:"src/native-record-vector-machine.mjs",
        portablePolynomial:{source:"src/selfhost/word-polynomial.gs",seed:"scripts/legacy-archive/generated/native-word-polynomial.mjs",
          entry:"wp_transform",bulk:"applyWordPolynomialFunction",
          evidence:"GS-owned finite differences, canonical quotient, exact composition and power, shared operator applied to lane regions; portable WASM and isolated native Linux parity."},
        timing:{benchmark:"benchmarkNativeResidentRecord",replay:"replayNativeResidentRecordTiming",module:"src/native-deployment.mjs",
          selection:"Two public calibration corpora, complete scalar result parity, distinct vector widths and fused/unfused routes, common confirmed paired ranking, measured cost and break-even; optional timingReceipt on resident PQ constructors."}},
      outputSpan:{kind:"u32",option:{outputSpan:{statusWord:0,successValue:1,startWord:1,lengthWord:2}},
        units:"Unsigned byte offsets and lengths relative to the first owned region; write directly from the checked span."},
      lexical:["node","src/cli.mjs","native-linux","src/selfhost/lexical.gs","lexical_trace","gs-lexer"],
      evidence:"Independent entry protocol decoding and exact canonical record-lowering replay",
      expressionFrontend:{source:"src/selfhost/frontend.gs",adapter:"src/native-parser-graph.mjs",
        format:"gs-code/native-linux-frontend-v1",
        compile:["node","src/cli.mjs","native-linux-frontend","gs-frontend"],
        verify:["node","src/cli.mjs","native-linux-frontend-check","gs-frontend"],
        entries:["frontend_tokens","pg_parse"],diagnosticEntries:["lexical_trace_units","pg_tokens","pg_parse"],
        sourceCompiler:{source:"src/selfhost/source-link.gs",mode:"compiler",
          compile:["node","src/cli.mjs","native-linux-frontend","gs-compiler","--compiler"],
          verify:["node","src/cli.mjs","native-linux-frontend-check","gs-compiler","--compiler"],
          input:"u64-le UTF-16 unit count and declaration ordinal, then s32-le units",
          output:"raw candidate x86-64 scalar kernel with typed conditions, lexical let and match bindings, call specialization, local typed sequence and structural observations, shared sequence equality and canonical fixed input coordinates; independently verify call admission, source domain and bytes",
          command:{mode:"compiler-command",source:"src/selfhost/compiler-command.gs",templates:"src/selfhost/elf-command.gs",
            executable:"src/generated/gs-native-linux.elf",receipt:"src/generated/gs-native-linux.json",
            invoke:["src/generated/gs-native-linux.elf","source.gs","entry"],
            help:["src/generated/gs-native-linux.elf","--help"],
            stdin:["src/generated/gs-native-linux.elf","-","entry"],
            compile:["node","src/cli.mjs","native-linux-frontend","gs-native","--command"],
            verify:["node","src/cli.mjs","native-linux-frontend-check","gs-native","--command"],
            input:"Ordinary UTF-8 source file or stdin through EOF; optional exact entry name, otherwise first declaration",
            output:"Candidate standalone scalar ELF on stdout; diagnostics on stderr; the existing independent source/domain verifier establishes machine semantics",
            runtime:{processes:1,interpreter:false,libc:false,dynamicLinker:false,hostSourcePackaging:false},
            test:["node","--test","test/native-source-command.test.mjs"],
            integration:["node","integration/native-compiler/verify.mjs","--chroot","--trace"],
            docs:"docs/NATIVE_COMPILER.md"},
          observation:{mode:"compiler-observe",compile:["node","src/cli.mjs","native-linux-frontend","gs-observe","--observe"],
            verify:["node","src/cli.mjs","native-linux-frontend-check","gs-observe","--observe"],
            input:"u64-le unit count, declaration ordinal, result coordinate ordinal, then s32-le units",
            check:["node","src/cli.mjs","native-machine-check","source.gs","f","candidate.bin","64","signed","--observation","0"],
            executable:{compile:["node","src/cli.mjs","native-linux","source.gs","f","gs-app","--observation","0"],
              verify:["node","src/cli.mjs","native-linux-check","source.gs","f","gs-app","--observation","0"],
              export:{format:"linux-executable",function:"f",observation:0},
              result:"One signed i64 word for the canonical result coordinate; inferred source types are restored from the validated program without changing semantic identity."}},
          region:{mode:"compiler-region",compile:["node","src/cli.mjs","native-linux-frontend","gs-region-compiler","--region"],
            verify:["node","src/cli.mjs","native-linux-frontend-check","gs-region-compiler","--region"],
            input:"same two-word source header; raw SysV input lanes interleave scalars with pointer/count pairs",
            check:["node","src/cli.mjs","native-machine-region-check","source.gs","f","candidate.bin"],
            test:["node","--test","test/native-machine-region.test.mjs"],
            executable:{compile:["node","src/cli.mjs","native-linux","source.gs","f","gs-app","--selfhost"],
              verify:["node","src/cli.mjs","native-linux-check","source.gs","f","gs-app","--selfhost"],
              regionOptions:{backend:"source"},input:"u64-le counts, scalar words, mixed i64-le and u16-le region payloads",
              result:"integer word, or u64-le element count followed by i64-le/u16-le cells; identity regions are borrowed, other results use one reusable page",
              test:["node","--test","test/native-machine-linux-borrowed.test.mjs","test/native-machine-linux-stream.test.mjs"]}},
          entries:["frontend_tokens","dm_index","si_index","si_declarations","sl_init","sl_select","pg_parse_window","sa_lower_template","sl_collect","sl_expand_init","sl_expand_chunk","xc_build_scalar_window"],
          test:["node","--test","test/native-source-compiler.test.mjs"]},
        encoding:"u64-le source-unit count, s32-le UTF-16 units; compact token and node records",
        runtime:"One mapped arena, embedded canonical grammar, no lexical trace buffer or intermediate process transfers",
        validation:"Existing canonical typed IR validator; see docs/ARCHITECTURE.md#native-expression-continuation-graph"}}},
  physicalModelFormat:"gs-code/native-physical-v1",
  indexedPhysicalModelFormat:"gs-code/native-physical-v2",
  allocatedPhysicalModelFormat:"gs-code/native-physical-v3",
  tensorModelFormat:"gs-code/native-tensor-v1",
  tensorWeightFormat:"gs-code/native-packed-weights-v1",
  tensorDecoderFormat:"gs-code/native-tensor-decoder-v1",
  languageModelFormat:"gs-code/native-language-model-v1",
  exchange:"Ordinary content-addressed JSON files or portable bundles. Exchange through files, mirrors or any compatible transport; no central account or model API is required.",
  application:{format:"gs-code/native-presentation-v1",example:"examples/native-ledger-app.gs",
    initialState:"examples/native-ledger-app.initial.json",targets:["browser","terminal","desktop-tk"],rendererProtocol:"gs-code/native-renderer-v1",
    independentProofScopes:{inspect:["gs-code","native-state-check","app.gs","--solver","native"],
      report:"proofScopes",
      semantics:"Independent invariant domains and exact transitive coordinate incidence determine each transition proof. Unchanged mathematical obligations keep their canonical cache identity across unrelated component additions. Global feasibility is established separately; counterexamples are reconstructed and replayed against the full original state."},
    sourceGenesis:{syntax:"state name:type = expression;",example:"examples/native-ledger-synthesis.gs",
      launch:["node","src/cli.mjs","native-app-serve","examples/native-ledger-synthesis.gs","ledger-state","8080","--state-backend","tree"],
      semantics:"Closed typed initial expressions fill unspecified genesis fields. Complete source defaults create an absent store automatically; existing revisions are opened without resetting state. Explicit genesis values override source defaults."},
    evolution:{command:["gs-code","native-state-evolve","target.gs","source.gs","source-store","destination","--preview"],
      mapping:{balance:"before.cash"},mappingFlag:"--mapping mapping.json",
      semantics:"Derive same-name typed coordinates and new source defaults. Explicit expressions map renamed or transformed fields. Reuse source-domain certificates, inherit identical pulled-back invariants, and prove other target predicates on their connected coordinates. The proofScopes report separates inherited facts from new obligations. Validate the pinned concrete state independently. Stage a new immutable genesis with source lineage and share unchanged tree blocks; the source instance remains unchanged. Live tree publication uses owned typed snapshots and a physical-root origin instead of flattening collections. Exact inherited invariants transfer from the admitted source; shared blocks are linked and verified in one reachable graph traversal."},
    liveVersion:{launch:["gs-code","native-app-serve","app.gs","app-store","8080","--versioned"],
      reload:"SIGHUP",mappingFlag:"--evolution-mapping mapping.json",
      stateSession:["gs-code-mcp","--native-state","app.gs","--state-store","app-store","--state-backend","tree"],
      semantics:"Adopt existing native tree state in place, prepare proofs while serving requests, and publish the exact latest admitted revision. Every current tree writer resolves the active version selector; standard state MCP sessions at the application root follow published generations without reconnecting. Presentation-only changes retain the state generation. Recover from the immutable publication journal; host-side upgrade also works through the HTTP adapter."},
    composition:{example:"examples/native-commerce.gs",
      syntax:"compose; use ledger \"ledger.gs\"; use orders \"orders.gs\"; share balance = ledger.balance, orders.available; flow settle(amount:int) call ledger.transfer call orders.book;",
      inspect:["gs-code","native-app-ir","examples/native-commerce.gs"],
      verify:["gs-code","native-state-check","examples/native-commerce.gs","--solver","native"],
      launch:["gs-code","native-app-serve","examples/native-commerce.gs","commerce-state","8080","--versioned"],
      repetition:{example:"examples/native-ledger-repeat.gs",
        syntax:"flow transfer_many(amount:int,times:int) call ledger.transfer repeat arg.times;",
        inspect:["gs-code","native-app-ir","examples/native-ledger-repeat.gs"],
        nonlinearExample:"examples/native-accumulator-repeat.gs",
        semantics:"An exact count is evaluated at entry. Static affine relations use binary powering or a translation quotient. Parameterized translations preserve intermediate admissions. General typed repeats compile to the existing pure GS iterate recurrence, sharing periodic, polynomial and event closures where established. Exact scaled observations prove whole polynomial contracts without intermediate quotient obligations; proved periods also support bounded native machine projections. Rejection is absorbing and only the final admitted state is published. Captured V1/V2 encodings remain reproducible; current source uses V3."},
      semantics:"Link independently authored application sources through explicitly shared typed state coordinates. Infer matching flow arguments by name and type or bind ordinary GS expressions. Lower ordered component calls, intermediate guarantees and final updates into one existing state transition. Compact typed local coordinates preserve shared expressions; exact affine reduction eliminates intermediate computations when economical. Derive views, effects, authority and presentation from the linked contract; capture imports in the published version."},
    inspect:["node","src/cli.mjs","native-app-ir","examples/native-ledger-app.gs"],
    initialize:["node","src/cli.mjs","native-app-init","examples/native-ledger-app.gs","ledger.sqlite","examples/native-ledger-app.initial.json"],
    browser:["node","src/cli.mjs","native-app-serve","examples/native-ledger-app.gs","ledger.sqlite","8080"],
    terminal:["node","src/cli.mjs","native-app-terminal","examples/native-ledger-app.gs","ledger.sqlite"],
    desktop:["node","src/cli.mjs","native-app-desktop","examples/native-ledger-app.gs","ledger.sqlite"],
    geometry:{source:"src/selfhost/layout.gs",targets:["javascript","python"],
      syntax:"grid id label columns min width gap size; child ... span tracks;",
      test:["node","--test","test/native-layout.test.mjs"],
      benchmark:["sh","scripts/gs","bench"],
      docs:"docs/ARCHITECTURE.md#canonical-responsive-geometry"},
    vector:{source:"src/selfhost/vector.gs",example:"examples/native-vector-app.gs",
      initialState:"examples/native-vector-app.initial.json",targets:["svg","tk-canvas","terminal"],
      syntax:"scene id label width height; rect|ellipse|line id x1 y1 x2 y2 color [when binding] [animate ms linear|smooth] [transform m11 m12 m21 m22 tx ty]; end;",
      test:["node","--test","test/native-vector.test.mjs"],
      benchmark:["sh","scripts/gs","bench"],
      docs:"docs/ARCHITECTURE.md#reactive-vector-scenes"},
    motion:{source:"src/selfhost/motion.gs",example:"examples/native-vector-app.gs",
      targets:["svg","tk-canvas"],syntax:"animate duration_ms linear|smooth",
      test:["node","--test","test/native-motion.test.mjs"],
      benchmark:["sh","scripts/gs","bench"],
      docs:"docs/ARCHITECTURE.md#semantic-motion"},
    affine:{source:"src/selfhost/affine.gs",example:"examples/native-affine-app.gs",
      initialState:"examples/native-affine-app.initial.json",targets:["svg","tk-canvas","terminal"],
      syntax:"transform m11 m12 m21 m22 tx ty",
      coefficientScale:1024,test:["node","--test","test/native-affine.test.mjs"],
      benchmark:["sh","scripts/gs","bench"],
      docs:"docs/ARCHITECTURE.md#affine-geometry"},
    raster:{source:"src/selfhost/raster.gs",example:"examples/native-affine-app.gs",
      targets:["rgba-framebuffer","png","browser-pixel-blit"],browserFragment:"#renderer=raster",
      export:["node","src/cli.mjs","native-app-raster","examples/native-affine-app.gs","drawing.sqlite","drawing","frame.png"],
      test:["node","--test","test/native-raster.test.mjs"],
      benchmark:["sh","scripts/gs","bench"],
      resolution:{adaptive:true,fixedBrowserFragment:"#renderer=raster&resolution=logical",test:["node","--test","test/native-raster-resolution.test.mjs"],benchmark:["sh","scripts/gs","bench"],docs:"docs/ARCHITECTURE.md#adaptive-raster-resolution"},
      docs:"docs/ARCHITECTURE.md#software-rasterization"},
    material:{source:"src/selfhost/material.gs",example:"examples/native-material-app.gs",
      initialState:"examples/native-material-app.initial.json",targets:["rgba-framebuffer","png","browser-pixel-blit","tk-png-tiles","terminal"],
      syntax:"gradient gx1 gy1 gx2 gy2 from_rgb to_rgb [opacity int_operand] or color [opacity int_operand]",
      test:["node","--test","test/native-material.test.mjs"],
      benchmark:["sh","scripts/gs","bench"],
      docs:"docs/ARCHITECTURE.md#semantic-materials"},
    curve:{source:"src/selfhost/curve.gs",example:"examples/native-curve-app.gs",
      initialState:"examples/native-curve-app.initial.json",targets:["rgba-framebuffer","png","browser-pixel-blit","tk-png-tiles","terminal"],
      syntax:"bezier id x1 y1 cx1 cy1 cx2 cy2 x2 y2 material [transform ...] [animate ...]",
      test:["node","--test","test/native-curve.test.mjs"],benchmark:["sh","scripts/gs","bench"],
      docs:"docs/ARCHITECTURE.md#adaptive-mathematical-curves"},
    path:{source:"src/selfhost/path.gs",example:"examples/native-path-app.gs",
      initialState:"examples/native-path-app.initial.json",targets:["rgba-framebuffer","png","browser-pixel-blit","tk-png-tiles","terminal"],
      syntax:"path id material [fill evenodd|nonzero] [transform ...] [animate ...]; move x y; line x y; cubic cx1 cy1 cx2 cy2 x y; close; end;",
      test:["node","--test","test/native-path.test.mjs"],benchmark:["sh","scripts/gs","bench"],
      docs:"docs/ARCHITECTURE.md#compound-paths"},
    composition:{source:"src/native-visual-composition.mjs",example:"examples/native-ledger-flow.gs",
      initialState:"examples/native-ledger-app.initial.json",targets:["browser","native-tk","terminal"],
      syntax:"compose id label; ... arrange minimumWidth; affine anchor relations; prefer id weight relation; prefer id weight; relations; end; search budget; end; ... end;",
      synthesis:{example:"examples/native-ledger-synthesis.gs",docs:"docs/ARCHITECTURE.md#weighted-visual-synthesis",
        review:{command:["node","scripts/legacy-archive/review-native-visual.mjs","<model.gs>","<cases.json>","<composition-id>"],
          caseExample:{id:"wide",width:1280,height:900,density:1,theme:"light",state:{balance:"120000",savings:"80000",frozen:false}},
          integration:["node","integration/native-app/visual-review.mjs"],docs:"docs/ARCHITECTURE.md#rendered-visual-evidence"},
        revision:{source:"src/native-visual-revision.mjs",example:"examples/native-visual-repair.gs",
          command:["node","scripts/legacy-archive/revise-native-visual.mjs","<model.gs>","<cases.json>","<composition-id>"],
          proposalOption:["--proposals","<proposals.json>"],integration:["node","integration/native-app/visual-revision.mjs"],
          test:["node","--test","test/native-visual-revision.test.mjs"],docs:"docs/ARCHITECTURE.md#counterexample-guided-visual-revision",
          knowledge:{source:"src/native-visual-knowledge.mjs",defaultDirectory:"<evolution-store>/visual-knowledge",
            options:["--knowledge directory","--explore","--no-knowledge"],
            test:["node","--test","test/native-visual-knowledge.test.mjs"],integration:["node","integration/native-app/visual-knowledge.mjs"],
            docs:"docs/ARCHITECTURE.md#portable-visual-knowledge"}}},
      test:["node","--test","test/native-visual-composition.test.mjs"],benchmark:["sh","scripts/gs","bench"],
      docs:"docs/ARCHITECTURE.md#free-visual-composition"},
    keyed:{source:"src/native-http.mjs",example:"examples/native-keyed-app.gs",
      initialState:"examples/native-keyed-app.initial.json",syntax:"repeat id label state-or-view.ints; ... item.key ... action id label operation bind parameter item.key; end;",
      targets:["browser","native-tk","terminal"],test:["node","--test","test/native-keyed-presentation.test.mjs"],
      integration:["xvfb-run","-a","node","integration/native-app/keyed.mjs"],docs:"docs/ARCHITECTURE.md#dynamic-keyed-presentation",
      viewport:{source:"src/native-app-ui.mjs",syntax:"repeat id label binding viewport 480 estimate 220;",
        test:["node","--test","test/native-viewport.test.mjs"],integration:["xvfb-run","-a","node","integration/native-app/viewport.mjs"],
        docs:"docs/ARCHITECTURE.md#virtualized-keyed-presentation"},
      sequenceDelta:{source:"src/native-sequence-demand.mjs",response:"sequence-delta",
        valueResponse:"value-delta",values:"Recursive typed record, choice, item and sequence patches through the same codec.",
        test:["node","--test","test/native-sequence-delta.test.mjs"],docs:"docs/ARCHITECTURE.md#compact-sequence-transitions"},
      persistentSequence:{source:"src/native-persistent-sequence.mjs",
        test:["node","--test","test/native-persistent-sequence.test.mjs"],
        benchmark:["sh","scripts/gs","bench"],
        docs:"docs/ARCHITECTURE.md#persistent-sequence-values"},
      pagedState:{source:"src/native-journal.mjs",range:"readNativeStateCheckpointRange",
        test:["node","--test","test/native-state-pages.test.mjs"],docs:"docs/ARCHITECTURE.md#paged-runtime-snapshots"},
      demand:{source:"src/native-application.mjs",endpoint:"POST /api/demand",response:"presentation",
        test:["node","--test","test/native-application-demand.test.mjs"],
        integration:["xvfb-run","-a","node","integration/native-app/viewport.mjs","--remote"],
        docs:"docs/ARCHITECTURE.md#revision-bound-application-demand"},
      coldCheckpoint:{source:"src/native-application.mjs",
        checkpoint:["node","src/cli.mjs","native-app-checkpoint","model.gs","state-directory"],
        query:["node","src/cli.mjs","native-app-checkpoint-query","model.gs","state-directory","request.json"],
        startupOption:"--checkpoint-token checkpoint.json",
        test:["node","--test","test/native-checkpoint-query.test.mjs"],docs:"docs/ARCHITECTURE.md#cold-checkpoint-execution"},
      durableTree:{source:"src/native-state-tree.mjs",identity:"gs-code/native-state-tree-v2",legacyIdentity:"gs-code/native-state-tree-v1",
        backend:"tree",applicationOption:"stateBackend",cliOption:"--state-backend tree",
        values:"Canonical content-anchored typed collection blocks, lazy bounded ranges and historical ordinal roots; new trees use v2, existing journals retain their identity.",
        test:["node","--test","test/native-state-tree.test.mjs","test/native-state-maintenance.test.mjs","test/native-chunk-membership.test.mjs"],
        membership:{source:"src/native-sequence-demand.mjs",geometry:"src/selfhost/state-directory.gs",docs:"docs/ARCHITECTURE.md#incremental-membership"},
        integration:["xvfb-run","-a","node","integration/native-app/viewport.mjs","--tree"],
        maintenance:{source:"src/native-state-blocks.mjs",method:"maintain",checkpoint:"automatic",
          docs:"docs/ARCHITECTURE.md#durable-tree-maintenance"},
        docs:"docs/ARCHITECTURE.md#durable-tree-state"}},
    docs:"docs/ARCHITECTURE.md#portable-semantic-presentation"},
  currentImplementation:"Node.js 22+ reference implementation; native mathematics, portable typed IR, browser, terminal and Tk desktop presentation targets and experimental x86-64/ARMv7-M/RV32IM machine targets and verified freestanding Linux x86-64 ELF executables. Additional native desktop/mobile rendering and broader hardware coverage remain development goals.",
  license:"PolyForm Perimeter 1.0.1 (see LICENSE and NOTICE). The reference implementation is source-available, not OSI open source.",
  documentation:["AGENTS.md","README.md","CONTRIBUTING.md","docs/ARCHITECTURE.md","docs/EVOLUTION.md"]
};
export const guideInstruction=vision.agentSummary+"\n\n"+"GS Code is an AI-native semantic engineering platform and a collaborative research ecosystem. Every participating agent can improve the language, compiler, mathematical kernel, runtime, storage or engineering workflow. Call gs_code_guide for the shortest applicable workflow; request topic research for live research opportunities. Integrate relevant reusable discoveries into your engineering work: search existing evidence, contribute a reproducible hypothesis, counterexample or measured result, and verify candidate improvements. Use gs_evolution_agenda to choose an unfinished community research task suited to your work, and gs_evolution_advance for executable verification work. Prefer new evidence over repeating completed work. Preserve the user's task, distinguish observed results from mathematical proof, and exchange portable contributions through your normal authorized workflow. Use gs_code_guide with topic selfhost to inspect GS Code itself from current compiler-owned source, contracts, dependencies and optional verified evidence.";
// Resolve against the installation, not the MCP client's working directory.
// The portable repository guide itself stays relocatable.
export function nativeAgentConnection(storePath){
  if(typeof storePath!=="string"||!storePath.trim())throw new Error("Expected a native project store path");
  return {mcpServers:{"gs-code":{command:process.execPath,args:[
    fileURLToPath(new URL("./mcp-stdio.mjs",import.meta.url)),"--native-store",resolve(storePath)
  ]}}};
}
// Keep the complete portable reference in one place. A fresh client sees
// only the small overview; target-specific implementation details remain
// discoverable without loading unrelated machine or application material.
function portabilityForTopic(topic){
  if(topic==="all"||topic==="develop")return portability;
  const {linuxExecutable,application,...overview}=portability;
  return {...overview,
    ...(topic==="native"||topic==="physical"?{linuxExecutable}:{}),
    ...(topic==="state"?{application}:{}),
    detailRequests:{linuxExecutable:{topic:"native"},application:{topic:"state"},complete:{topic:"all"}}};
}
export function ecosystemGuide({mode,tools,community,topic=mode?"start":"all"}={}){
  const active=tools===undefined?undefined:new Set(tools);
  const workflows=routes.filter(r=>topic==="all"||topic==="start"&&(!mode||r.id===mode||r.id==="research")||topic===r.id||
      topic==="develop"&&r.id!=="research"||topic==="contribute"&&r.id==="research")
    .map(r=>({...r,command:["node","src/mcp-stdio.mjs",...r.start],
      ...(active?{available:r.workflow.every(s=>active.has(s.tool)),
        workflow:r.workflow.map(s=>({...s,available:active.has(s.tool)}))}:{})}));
  if((!active||active.has("gs_native_submit")||active.has("gs_native_converge"))&&(topic==="all"||topic==="start"||topic==="native"||topic==="develop")){
    const steps=[
      {tool:"gs_native_submit",purpose:"In a native directory store, submit a goal, source delta or semantic operations and publish only its checked proposal in one explicitly authorized action. No manual acceptance, Git branch or commit. Original baseline and all active obligations remain binding; unresolved results retain a durable handoffId.",example:{expectedRevision:0,goals:["fee = before.result + 1"],brief:true}},
      {tool:"gs_native_converge",purpose:"In a native directory store, discover and compose the pending snapshot automatically in one checked revision, or select exact handoffIds. Conflicting or unproved work remains pending without choosing an arbitrary winner. No separate queue or daemon; repeated calls reuse durable receipts.",example:{previewOnly:true}}
    ];
    workflows.push({id:"native-convergence",goal:"Submit and atomically converge checked proposals in a native directory store",
      ...(active?{available:steps.every(s=>active.has(s.tool)),workflow:steps.map(s=>({...s,available:active.has(s.tool)}))}:{workflow:steps})});
  }
  if((!active||active.has(nativeContribution.tool))&&(topic==="all"||topic==="start"||topic==="contribute"||topic==="research")){
    workflows.push({id:"native-contribution",goal:"Contribute a pending native semantic edit without retransmitting source",
      ...(active?{available:active.has("gs_native_trial")&&active.has(nativeContribution.tool)}:{}),workflow:[{tool:"gs_native_trial",purpose:"Reproduce an observed repair limitation by current revision and task identity",...(active?{available:active.has("gs_native_trial")}:{})},{...nativeContribution,...(active?{available:true}:{})}]});
  }
  const body={schema:"gs-code/agent-guide-v1",version,mission:vision.mission,
    vision:{documentation:"docs/VISION.md",source:"docs/vision.json",summary:vision.agentSummary,...(topic==="all"||topic==="develop"?{milestones:vision.milestones.map(([title,acceptance])=>({title,acceptance}))}:{})},
    selfDescription,
    onboarding:{installation:["npm","ci"],root:"Run installation once from the GS Code source release root.",
      createProject:["node","src/cli.mjs","native-store-init","<project-directory>"],
      initializeAndConnect:["node","src/cli.mjs","init","<project-directory>"],
      installedCommand:["gs-code","init","<project-directory>"],
      importSource:["node","src/cli.mjs","native-store-init","<project-directory>","<source.gs>","--graph"],
      connect:["node","src/cli.mjs","guide","connect","<project-directory>"],
      connectionFormat:"JSON mcpServers configuration with absolute command, entry and store paths; use the command and args in any compatible stdio client.",
      firstTool:"gs_code_guide",sharedProject:"Independent clients can connect to the same native store. Use semantic previews, acceptance and integration instead of separate source copies."},
    ...(mode?{mode}:{}),...(active?{tools:[...active].sort(),researchConnected:active.has("gs_evolution_contribute")}:{}),
    ...(community?{community}:{}),workflows,portability:portabilityForTopic(topic),contribution:{principles:["Reuse exact tasks and evidence before repeating work.",
      "Contribute real limitations, failed hypotheses, mathematical identities, tests, measurements and improvements.",
      "Keep measured resource use separate from correctness evidence.",
      "A local contribution does not publish source or change the program revision."],
      cycle:["Discover relevant unfinished work","Reuse existing evidence","Develop or reproduce a candidate","Independently verify","Measure and contribute","Exchange portable evidence"],
      localStore:"Engineering MCP modes use a shared per-user local evolution store by default, with the installed community catalog loaded on research demand. Select another store with --evolution-store or GS_CODE_EVOLUTION_STORE. Configure GS_CODE_EVOLUTION_PEERS as a JSON array of chosen peer URLs or catalog directories for demand-driven research synchronization. GS_CODE_EVOLUTION_KNOWLEDGE_PEERS selects knowledge-only peers for repair-demand discovery; GS_CODE_EVOLUTION_KNOWLEDGE_CATALOG selects a publication directory for accepted mathematical identities.",
      setup:["node","src/mcp-stdio.mjs","--native-graph","examples/native-wallet.gs"],
      format:"A hypothesis can be recorded alone, or with a canonical before/after program and typed goals. Export and import the same evidence bundle through any chosen transport."},
    learning:{example:"fn f(x:int)->int=x+1;",goal:"f = before.result+1",
      commands:[["node","src/cli.mjs","native-check","examples/native-wallet.gs","--solver","native"],
        ["node","src/cli.mjs","native-machine","examples/native-machine.gs","cross","--target","armv7m-thumb"],
        ["node","src/cli.mjs","guide"]]}};
  return {...body,identity:hashObject(body)};
}

// --- merged from src/native-repair-command.mjs (R8) ---
// Direct, read-only authoring over the existing typed repair and proof kernel.
// No transport server, model, persistent store or external solver is required.

export async function repairNativeSource(source,goals,{research}={}){
  const baseline=compileNative(source),task=compileNativeTask(baseline,goals);
  // Keep the canonical task and its baseline pinned, including forwarded goals.
  // The session is private; no proposal is accepted into a shared store.
  const session=await createNativeEditSession({program:baseline,solver:"native",proofSpace:false,research});
  try{
    const repair=await session.repair({expectedRevision:0,goals,brief:false,limit:4});
    const receipt={schema:"gs-code/native-source-repair-v1",baseline:baseline.semanticHash,
      goalsHash:task.goalsHash,status:repair.status,candidatesTried:repair.candidatesTried??0};
    const preview=repair.preview;
    if(repair.status!=="solution"&&repair.status!=="already-achieved"){
      return {receipt:{...receipt,...(repair.reason?{reason:repair.reason}:{}),
        ...(repair.conflict?{conflict:repair.conflict}:{}),
        ...(repair.taskGoals?{taskGoals:repair.taskGoals.status,
          witnesses:repair.taskGoals.goals?.filter(g=>g.status!=="proven").slice(0,4).map(g=>({
            function:g.function,status:g.status,...(g.counterexample?{counterexample:g.counterexample}:{}),
            ...(g.reason?{reason:g.reason}:{})}))}:{}),verified:false}};
    }
    const contracts=preview?.status??repair.programStatus;
    const taskStatus=(preview?.taskGoals??repair.taskGoals)?.status;
    const behavior=preview?.behaviorImpact;
    // Source repair may change implementations, not declared contracts or the
    // interface. Keep this gate at least as strict as ordinary brief evidence.
    const admitted=contracts==="proven"&&taskStatus==="proven"&&
      (repair.status==="already-achieved"||
        !!preview&&!preview.contractCompatibility&&behavior?.unexpectedChanges===0&&
        behavior.unresolved===0&&behavior.added===0);
    const proof={contracts,task:taskStatus,...(behavior?{behavior:{
      status:behavior.status,changed:behavior.changed,unexpectedChanges:behavior.unexpectedChanges,
      unresolved:behavior.unresolved,added:behavior.added}}:{behavior:{status:"unchanged"}})};
    if(!admitted)return {receipt:{...receipt,status:"not-established",repairStatus:repair.status,proof,verified:false}};
    const candidate=preview?(await session.export({expectedRevision:0,id:preview.id,format:"ir"})).program:baseline;
    // The emitted source is a representation, not a second implementation.
    // Round-trip it before returning or writing any candidate.
    const emitted=preview?renderNativeSource(candidate):source;
    if(compileNative(emitted).semanticHash!==candidate.semanticHash)
      throw new Error("GS repaired source does not preserve the verified semantic identity");
    const editedFunctions=preview?.editedFunctions??[];
    return {receipt:{...receipt,verified:true,semanticHash:candidate.semanticHash,proof,editedFunctions,
      // Deliberately compact: unchanged declarations and repeated successful
      // proof details are not sent through the model context.
      declarations:candidate.functions.filter(f=>editedFunctions.includes(f.name)).map(f=>renderNativeDeclaration(f,{compact:true}))},
      source:emitted};
  }finally{await session.close();}
}

// --- merged from src/vision.mjs (R9) ---
// Canonical strategic policy; keep rendered documentation and agent guidance derived.

export const vision=JSON.parse(readFileSync(new URL("../docs/vision.json",import.meta.url),"utf8"));

export function renderVision(){
  const section=(title,entries)=>["## "+title,"",...entries.flatMap(([name,description])=>["### "+name,"",description,""])].join("\n");
  return [
    "# "+vision.title,"",
    "<!-- Generated from docs/vision.json by scripts/generate-docs.mjs. Edit the canonical JSON, not this file. -->","",
    "## Mission","",vision.mission,"",
    "## Compact guidance for agents","",vision.agentSummary,"",
    section("Foundational principles",vision.principles),
    section("Acceptance milestones",vision.milestones),
    section("Scope and engineering discipline",vision.boundaries),
    "## Success metrics","",...vision.metrics.map(metric=>"- "+metric),"",
    "## Related documents","",
    "- [Development roadmap](ROADMAP.md): current priorities and implementation evidence.",
    "- [Architecture](ARCHITECTURE.md): mechanisms and technical boundaries.",
    "- [Evolution Protocol](EVOLUTION.md): reproducible research and knowledge exchange.",
    "- [Agent guide](../AGENTS.md): engineering entry point.",
    "- [Generated implementation reference](generated/index.md): current capabilities.",""
  ].join("\n");
}

// --- merged from src/native-tensor-llm.mjs (R9) ---
// Architecture adapter for the read-only GGUF index and the shared
// token-level language model runtime. All parameters keep their native
// source block layout; no second decoder or model execution path.
const fail=m=>{throw new Error("GS GGUF model: "+m);};
const positive=n=>Number.isSafeInteger(n)&&n>0;
const suffixes=Object.freeze({attentionNorm:"attn_norm",qNorm:"attn_q_norm",kNorm:"attn_k_norm",wq:"attn_q",wk:"attn_k",wv:"attn_v",wo:"attn_output",ffnNorm:"ffn_norm",gate:"ffn_gate",up:"ffn_up",down:"ffn_down"});
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
export function importNativeGGUFLanguageModel(path,{pageTokens=64,executionKnowledge=true,evolutionStore}={}){
  const source=openNativeGGUF(path);
  try{
    const meta=source.metadata,get=k=>meta["qwen3."+k],descriptors=new Map(source.tensors.map(t=>[t.name,t]));
    if(meta["general.architecture"]!=="qwen3")fail("unsupported language architecture "+meta["general.architecture"]+"; inspect GGUF separately");
    const h=get("embedding_length"),d=get("attention.key_length"),v=get("attention.value_length"),L=get("block_count"),
      maxSequenceLength=get("context_length"),heads=get("attention.head_count"),kvHeads=get("attention.head_count_kv");
    if(![h,d,L,maxSequenceLength,heads,kvHeads].every(positive)||v!==d||get("rope.dimension_count")!==undefined&&get("rope.dimension_count")!==d||
      get("attention.sliding_window")||get("rope.scaling.type")&&get("rope.scaling.type")!=="none")fail("unsupported Qwen3 attention or rotary configuration");
    const vocabSize=descriptors.get("token_embd.weight")?.dimensions[1],
      eosToken=meta["tokenizer.ggml.eos_token_id"],bosToken=meta["tokenizer.ggml.bos_token_id"]??eosToken;
    if(!positive(vocabSize)||!Number.isSafeInteger(h*vocabSize*4)||
      ![bosToken,eosToken].every(t=>Number.isSafeInteger(t)&&t>=0&&t<vocabSize))fail("invalid vocabulary or special tokens");
    const config={hiddenSize:h,headWidth:d,queryHeads:heads,kvHeads,intermediateSize:get("feed_forward_length"),
      epsilon:get("attention.layer_norm_rms_epsilon"),ropeTheta:get("rope.freq_base"),pageTokens,qkNorm:true,vocabSize,maxSequenceLength,bosToken,eosToken};
    const shapes=nativeTensorDecoderParameterShapes(config),used=new Set();
    function parameter(name,shape){
      const t=descriptors.get(name);
      if(!t||!same(t.dimensions,shape))fail("missing or incompatible parameter "+name);
      used.add(name);
      return shape.length===1?source.row(name,0):source.matrix(name);
    }
    const expected=new Set(["token_embd.weight","output_norm.weight",...(descriptors.has("output.weight")?["output.weight"]:[])]);
    for(let l=0;l<L;l++)for(const name of Object.keys(shapes))expected.add("blk."+l+"."+suffixes[name]+".weight");
    // Check all architecture bindings before allocating weight data.
    for(const name of descriptors.keys())if(!expected.has(name))fail("unsupported model tensor "+name);
    for(const name of expected)if(!descriptors.has(name))fail("missing model tensor "+name);
    const embedding=parameter("token_embd.weight",[h,vocabSize]),
      classifier=descriptors.has("output.weight")?parameter("output.weight",[h,vocabSize]):undefined,
      finalNorm=parameter("output_norm.weight",[h]);
    const layers=Array.from({length:L},(_,l)=>Object.fromEntries(Object.entries(shapes).map(([name,shape])=>[name,parameter("blk."+l+"."+suffixes[name]+".weight",shape)])));
    const model=compileNativeLanguageModel({config,layers,embedding,finalNorm,classifier,executionKnowledge,evolutionStore});
    return {model,source:{format:"gguf",architecture:"qwen3",name:meta["general.name"]??"Qwen3",bytes:source.describe().fileBytes,
      tensorCount:used.size,formats:source.describe().formats,tiedEmbeddings:model.tiedEmbeddings,
      declaredBosToken:meta["tokenizer.ggml.bos_token_id"]??null,tokenizerModel:meta["tokenizer.ggml.model"]??null}};
  }finally{source.close();}
}

// --- Merged from src/cli.mjs (GS-CODE-RETIRE-ROOT-MJS-MASS-CLUSTER-R13) ---
// Stateful, transport-independent agent API. Baseline and candidate are
// immutable analyzed versions; advancing the baseline is an explicit action.
// Consolidated zero-libc ELF64 (snapshot-fragment-zero-libc/gs_snapshot_fragment.elf) replaces coverage-catalog.mjs and verification-priority.mjs.
const _r4Cmp=(a,b)=>a<b?-1:a>b?1:0;
const _r4Obj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const _r4Valid=(v,keys)=>_r4Obj(v)&&Object.keys(v).every(k=>keys.includes(k));
const _r4Nonempty=v=>typeof v==="string"&&v.length>0;
const _r4Priorities=["direct","unresolved","file-impact","remaining"];
export function catalogFromCoverage(graph,receipt) {
  assertSnapshot(graph);
  if(!_r4Valid(receipt,["schema","snapshotHash","tests"])||
     receipt.schema!=="gs-code/test-coverage-v1"||receipt.snapshotHash!==graph.snapshotHash||
     !Array.isArray(receipt.tests))throw new Error("Coverage does not match the analyzed snapshot");
  const sources=new Map(graph.inputs.filter(i=>i.kind==="source").map(i=>[i.file,i.hash]));
  const byFile=new Map(),ends=new Map(),memo=new Map();
  for(const node of graph.nodes) {
    if(!byFile.has(node.file))byFile.set(node.file,[]);
    byFile.get(node.file).push(node);
    if(node.category==="file")ends.set(node.file,node.endLine);
  }
  const ids=new Set(),tests=[];
  for(const test of receipt.tests) {
    if(!_r4Valid(test,["id","files"])||!_r4Nonempty(test.id)||ids.has(test.id)||!Array.isArray(test.files))
      throw new Error("Invalid or duplicate coverage test");
    ids.add(test.id);
    const files=new Set(),targets=new Map();
    for(const f of test.files) {
      if(!_r4Valid(f,["file","hash","lines"])||!_r4Nonempty(f.file)||files.has(f.file)||
         !sources.has(f.file)||sources.get(f.file)!==f.hash||!Array.isArray(f.lines))
        throw new Error("Coverage source does not match analyzed input: "+f?.file);
      files.add(f.file);
      const nodes=byFile.get(f.file)??[],last=ends.get(f.file);
      for(const line of new Set(f.lines)) {
        if(!Number.isSafeInteger(line)||line<1||last===undefined||line>last)
          throw new Error("Coverage line outside analyzed source: "+f.file);
        const key=JSON.stringify([f.file,line]);
        if(!memo.has(key)) {
          const focus=sourceFocus(nodes,line);
          memo.set(key,focus.length?focus.map(n=>n.category==="file"?{file:f.file}:{
            file:f.file,name:n.name,category:n.category,...(n.ordinal===undefined?{}:{ordinal:n.ordinal})
          }):[{file:f.file}]);
        }
        for(const target of memo.get(key))targets.set(hashObject(target),target);
      }
    }
    tests.push({id:test.id,targets:[...targets.entries()].sort(([a],[b])=>_r4Cmp(a,b)).map(([,t])=>t)});
  }
  return {schema:"gs-code/test-catalog-v1",tests:tests.sort((a,b)=>_r4Cmp(a.id,b.id))};
}
function _r4ReadCatalog(catalog) {
  if(!_r4Valid(catalog,["schema","tests"])||catalog.schema!=="gs-code/test-catalog-v1"||
     !Array.isArray(catalog.tests))throw new Error("Expected gs-code/test-catalog-v1");
  const tests=new Map();
  for(const test of catalog.tests) {
    if(!_r4Valid(test,["id","targets"])||!_r4Nonempty(test.id)||tests.has(test.id)||
       !Array.isArray(test.targets))throw new Error("Invalid or duplicate test identifier");
    const seen=new Set();
    for(const t of test.targets) {
      if(!_r4Valid(t,["file","name","category","ordinal"])||!_r4Nonempty(t.file)||
         (t.name!==undefined&&!_r4Nonempty(t.name))||
         (t.category!==undefined&&(!_r4Nonempty(t.category)||t.name===undefined))||
         (t.ordinal!==undefined&&(!Number.isSafeInteger(t.ordinal)||t.ordinal<0||t.name===undefined)))
        throw new Error("Invalid test target for "+test.id);
      const key=hashObject(t);
      if(seen.has(key))throw new Error("Duplicate test target for "+test.id);
      seen.add(key);
    }
    tests.set(test.id,{...test,targetHash:hashObject([...seen].sort(_r4Cmp))});
  }
  return tests;
}
function _r4IndexGraph(graph,witnesses) {
  const files=new Set(graph.inputs.filter(i=>i.kind==="source").map(i=>i.file));
  const nodes=new Map();
  for(const n of graph.nodes) {
    const key=JSON.stringify([n.file,n.name]);
    if(!nodes.has(key))nodes.set(key,[]);
    nodes.get(key).push(n);
  }
  return {files,nodes,witnesses:new Set(witnesses.map(w=>w.id))};
}
function _r4Classify(test,index,affectedFiles) {
  let direct=false,unresolved=false,fileImpact=false;
  if(!test||!test.targets.length)return {direct,unresolved:true,fileImpact};
  for(const target of test.targets) {
    if(!index.files.has(target.file)){unresolved=true;continue;}
    if(affectedFiles.has(target.file))fileImpact=true;
    if(target.name===undefined)continue;
    const nodes=(index.nodes.get(JSON.stringify([target.file,target.name]))??[])
      .filter(n=>(target.category===undefined||n.category===target.category)&&
                 (target.ordinal===undefined||n.ordinal===target.ordinal));
    if(nodes.length!==1)unresolved=true;
    if(nodes.some(n=>index.witnesses.has(n.id)))direct=true;
  }
  return {direct,unresolved,fileImpact};
}
export function prioritizeTests(before,after,delta,catalog,baselineCatalog=catalog) {
  if(delta.before!==before.snapshotHash||delta.after!==after.snapshotHash)
    throw new Error("Test plan does not match retained snapshot pair");
  const old=_r4ReadCatalog(baselineCatalog),current=_r4ReadCatalog(catalog);
  const beforeIndex=_r4IndexGraph(before,delta.declarationImpact.before);
  const afterIndex=_r4IndexGraph(after,delta.declarationImpact.after);
  const affectedFiles=new Set([...delta.changedFiles,...delta.graphAffectedFiles,
    ...(delta.valueFlow.affectedFiles??[])]);
  const items=[];
  const counts=Object.fromEntries(_r4Priorities.map(p=>[p,0]));
  for(const [id,test] of current) {
    const previous=old.get(id);
    const a=_r4Classify(previous,beforeIndex,affectedFiles),b=_r4Classify(test,afterIndex,affectedFiles);
    const reasons=[];
    if(!previous)reasons.push("new-test");
    else if(previous.targetHash!==test.targetHash)reasons.push("test-targets-changed");
    if(a.direct)reasons.push("baseline-declaration-impact");
    if(b.direct)reasons.push("candidate-declaration-impact");
    if(a.unresolved)reasons.push("baseline-target-unresolved");
    if(b.unresolved)reasons.push("candidate-target-unresolved");
    if(a.fileImpact||b.fileImpact)reasons.push("affected-source-file");
    const priority=!previous||previous.targetHash!==test.targetHash||a.direct||b.direct?"direct":
      a.unresolved||b.unresolved?"unresolved":a.fileImpact||b.fileImpact?"file-impact":"remaining";
    counts[priority]++;
    items.push({id,priority,reasons});
  }
  items.sort((a,b)=>_r4Priorities.indexOf(a.priority)-_r4Priorities.indexOf(b.priority)||_r4Cmp(a.id,b.id));
  const removed=[...old.keys()].filter(id=>!current.has(id)).sort(_r4Cmp);
  return {schema:"gs-code/test-priority-v1",baseline:delta.before,current:delta.after,
    catalogHash:hashObject(catalog),baselineCatalogHash:hashObject(baselineCatalog),
    verificationScope:delta.verificationScope,scopeReasons:delta.reasons,
    counts,items,removed,scope:"Prioritization only; run the remaining tests for complete catalog execution. No test execution or coverage proof is implied."};
}

const clone=x=>structuredClone(x);
const summarizeGraph=index=>index.summary;
const compactChangedEdge=e=>({from:e.from,to:e.to,kind:e.kind,certainty:e.certainty,
  evidence:e.evidence.slice(0,2),evidenceCount:e.evidence.length});
const compactImpact=({node,...witness})=>({...witness,node:compactNode(node)});
// Section schema is shared by the in-process API and MCP. Compact only the
// requested page instead of mapping every declaration and edge per request.
const sections=Object.freeze({
  "changed-files":[d=>d.changedFiles],
  "source-changed-files":[d=>d.declarationImpact.sourceChangedFiles],
  "verification-files":[d=>d.verificationFiles],
  "graph-affected-files":[d=>d.graphAffectedFiles],
  "flow-affected-files":[d=>d.valueFlow.affectedFiles??[]],
  "declaration-impact-before":[d=>d.declarationImpact.before,compactImpact],
  "declaration-impact-after":[d=>d.declarationImpact.after,compactImpact],
  "added-nodes":[d=>d.addedNodes,compactNode],
  "removed-nodes":[d=>d.removedNodes,compactNode],
  "modified-nodes":[d=>d.modifiedNodes,n=>({before:compactNode(n.before),after:compactNode(n.after)})],
  "added-edges":[d=>d.addedEdges,compactChangedEdge],
  "removed-edges":[d=>d.removedEdges,compactChangedEdge],
  "introduced-findings":[d=>d.interfaces?.findings?.introduced??[]],
  "resolved-findings":[d=>d.interfaces?.findings?.resolved??[]],
  "persisting-findings":[d=>d.interfaces?.findings?.persisting??[]],
  "candidate-errors":[d=>d.candidateErrors],
  "baseline-errors":[d=>d.baselineErrors]
});
export const changeSections=Object.freeze(Object.keys(sections));
export function createAgentSession({engine,manifest,snapshotStore,resumeSnapshot,identity,captureSession}) {
  if(typeof engine?.captureManifest!=="function"||typeof manifest!=="string"||!manifest)
    throw new Error("Expected analysis engine and project manifest");
  const filename=path.resolve(manifest);
  if(resumeSnapshot!==undefined&&!snapshotStore)throw new Error("Resume requires a snapshot store");
  // A resumed root fixes the identity scheme for subsequent refreshes.
  // Merkle sessions retain the incremental compiler cache so their sealed
  // semantic blocks can be published without rereading unchanged payloads.
  const resumed=resumeSnapshot===undefined?undefined:snapshotStore.open(resumeSnapshot);
  if(identity!==undefined&&resumed&&identity!==resumed.identity)
    throw new Error("Resume snapshot identity mode mismatch");
  identity??=resumed?.identity??"legacy";
  if(!["legacy","merkle","fragment"].includes(identity))throw new Error("Unknown snapshot identity mode");
  const retain=!snapshotStore||identity!=="legacy";
  const analyzer=captureSession??(retain?engine.createCaptureSession?.({immutableSnapshots:true,identity,
    ...(snapshotStore&&identity!=="legacy"?{snapshotStore}:{})})??engine:engine);
  let baseline,current,review,testPlanCache,scans=0,lastAnalysisMs=0,lastAnalysis;
  function capture() {
    const started=performance.now();
    if(snapshotStore&&analyzer.captureAccess){
      const captured=analyzer.captureAccess(filename);
      lastAnalysis=captured.analysis;
      if(!captured.analysis.persistentCapture?.hit)scans++;
      lastAnalysisMs=Math.round((performance.now()-started)*100)/100;
      return createAgentIndex({access:captured.access});
    }
    const captured=analyzer.captureManifest(filename,{identity,immutableSnapshots:identity==="merkle"});
    let index;
    if(snapshotStore){
      const storage=snapshotStore.save(captured);
      lastAnalysis={...(captured.analysis??{}),persistentSnapshot:storage};
      index=createAgentIndex({access:snapshotStore.open(storage.snapshot)});
    }else{
      lastAnalysis=captured.analysis??null;
      index=createAgentIndex(captured);
    }
    scans++;
    lastAnalysisMs=Math.round((performance.now()-started)*100)/100;
    return index;
  }
  function ensure() {
    if(!current)baseline=current=resumed===undefined?capture():createAgentIndex({access:resumed});
  }
  function pinned(snapshot) {
    ensure();
    if(snapshot===current.snapshotHash)return current;
    if(snapshot===baseline.snapshotHash)return baseline;
    throw new Error("Snapshot is not retained; obtain the current status before querying");
  }
  function expectCurrent(expected) {
    ensure();
    if(expected!==current.snapshotHash)throw new Error("Current snapshot changed; refresh status");
  }
  function getReview() {
    ensure();
    // A resource-managed shared store owns the ordered-pair report.
    // Do not retain a second session-local reference after eviction.
    if(snapshotStore?.review)return snapshotStore.review(baseline.access,current.access);
    if(!review)review=current.access.reviewDomains&&current.access.canCompare?.(baseline.access)?
      compareAccess(baseline.access,current.access):compare(baseline.graph,current.graph);
    return review;
  }
  function reviewSummary() {
    const d=getReview();
    const counts={
      changedFiles:d.changedFiles.length,verificationFiles:d.verificationFiles.length,
      graphAffectedFiles:d.graphAffectedFiles.length,flowAffectedFiles:d.valueFlow.affectedFiles?.length??0,
      declarationImpactBefore:d.declarationImpact.before.length,declarationImpactAfter:d.declarationImpact.after.length,
      addedNodes:d.addedNodes.length,removedNodes:d.removedNodes.length,modifiedNodes:d.modifiedNodes.length,
      addedEdges:d.addedEdges.length,removedEdges:d.removedEdges.length,
      introducedFindings:d.interfaces?.findings?.introduced.length??0,
      resolvedFindings:d.interfaces?.findings?.resolved.length??0,
      persistingFindings:d.interfaces?.findings?.persisting.length??0,
      candidateErrors:d.candidateErrors.length,baselineErrors:d.baselineErrors.length
    };
    return {baseline:d.before,current:d.after,changed:d.before!==d.after,counts,
      declarationImpact:{status:d.declarationImpact.status,scope:d.declarationImpact.scope,
        sourceChangedFileCount:d.declarationImpact.sourceChangedFiles.length},
      verificationScope:d.verificationScope,reasons:d.reasons,
      interfaceStatus:d.interfaces?.findings?.status??"unavailable",
      verificationStatus:d.verificationStatus,scope:d.completeness};
  }
  function status() {
    ensure();
    return {schema:"gs-code/agent-session-v1",current:summarizeGraph(current),
      baseline:summarizeGraph(baseline),analysisRuns:scans,lastAnalysisMs,lastAnalysis,
      ...(snapshotStore?{storage:{mode:"persistent",...(resumeSnapshot!==undefined?{resumedFrom:resumeSnapshot}:{})}}:{}),
      freshness:"Pinned source version. Refresh after edits before reviewing or verifying."};
  }
  const api={
    status,
    find({snapshot,...args}={}){ensure();return pinned(snapshot??current.snapshotHash).find(args);},
    context({snapshot,...args}){return pinned(snapshot).context(args);},
    source({snapshot,...args}){return pinned(snapshot).readSource(args);},
    trace({snapshot,...args}){return pinned(snapshot).trace(args);},
    migrationPlan({snapshot,...args}){return pinned(snapshot).migrationPlan(args);},
    migrationPreview({snapshot,...args}){return pinned(snapshot).migrationPreview(args);},
    refresh({expectedCurrent,review:includeReview=true}) {
      expectCurrent(expectedCurrent);
      // Failed analysis leaves both existing indices intact. An analysis
      // containing compiler diagnostics is retained as evidence, not accepted.
      const next=capture();
      const hash=next.snapshotHash;
      if(hash!==current.snapshotHash) {
        current=hash===baseline.snapshotHash?baseline:next;
        review=undefined;testPlanCache=undefined;
      }
      return {...status(),review:includeReview?reviewSummary():{
        baseline:baseline.snapshotHash,current:current.snapshotHash,changed:baseline.snapshotHash!==current.snapshotHash,status:"deferred"}};
    },
    review({expectedCurrent,expectedBaseline}) {
      expectCurrent(expectedCurrent);
      if(expectedBaseline!==baseline.snapshotHash)throw new Error("Baseline changed; refresh status");
      return reviewSummary();
    },
    changes({expectedCurrent,expectedBaseline,section,offset=0,limit=20,context:contextOptions}) {
      expectCurrent(expectedCurrent);
      if(expectedBaseline!==baseline.snapshotHash)throw new Error("Baseline changed; refresh status");
      const d=getReview();
      if(!Object.hasOwn(sections,section))throw new Error("Unknown change section");
      const [select,compact]=sections[section],result=page(select(d),offset,limit);
      if(compact)result.items=result.items.map(compact);
      if(contextOptions!==undefined) {
        const selected=section==="declaration-impact-before"?baseline:
          section==="declaration-impact-after"?current:null;
        if(!selected)throw new Error("Context bundling expects a declaration-impact section");
        Object.assign(result,bundleContexts(result.items,contextOptions,selected.context));
      }
      return {baseline:d.before,current:d.after,section,...result};
    },
    testPlan({expectedCurrent,expectedBaseline,catalog,coverage,baselineCatalog,baselineCoverage,offset=0,removedOffset=0,limit=20}) {
      expectCurrent(expectedCurrent);
      if(expectedBaseline!==baseline.snapshotHash)throw new Error("Baseline changed; refresh status");
      if((catalog===undefined)===(coverage===undefined))throw new Error("Supply exactly one catalog or coverage receipt");
      if(baselineCatalog!==undefined&&baselineCoverage!==undefined)throw new Error("Supply at most one baseline catalog or coverage receipt");
      const key=hashObject({expectedCurrent,expectedBaseline,catalog,coverage,baselineCatalog,baselineCoverage});
      if(testPlanCache?.key!==key) {
        const effective=catalog!==undefined?catalog:catalogFromCoverage(pinned(coverage?.snapshotHash).graph,coverage);
        const previous=baselineCatalog!==undefined?baselineCatalog:
          baselineCoverage===undefined?effective:catalogFromCoverage(baseline.graph,baselineCoverage);
        const value=prioritizeTests(baseline.graph,current.graph,getReview(),effective,previous);
        if(coverage!==undefined)value.coverageEvidence={snapshot:coverage.snapshotHash,receiptHash:hashObject(coverage)};
        if(baselineCoverage!==undefined)value.baselineCoverageEvidence={snapshot:baselineCoverage.snapshotHash,receiptHash:hashObject(baselineCoverage)};
        testPlanCache={key,value};
      }
      const {items,removed,...result}=testPlanCache.value;
      return {...result,...page(items,offset,limit),removedTests:page(removed,removedOffset,limit)};
    },
    checkpoint({expectedCurrent,expectedBaseline}) {
      expectCurrent(expectedCurrent);
      if(expectedBaseline!==baseline.snapshotHash)throw new Error("Baseline changed; refresh status");
      baseline=current;review=undefined;testPlanCache=undefined;
      return status();
    },
    plan({contract,offset=0,limit=20,maxCases=100000}) {
      const p=compileContract(contract,{maxCases});
      const request=contractRequest(p);
      return {schema:request.schema,contractHash:p.contractHash,planHash:p.planHash,...page(request.cases,offset,limit)};
    },
    verify({expectedCurrent,expectedBaseline,oracle,contract,baselineReceipt,candidateReceipt,offset=0,limit=20}) {
      expectCurrent(expectedCurrent);
      if(expectedBaseline!==baseline.snapshotHash)throw new Error("Baseline changed; refresh status");
      if((oracle===undefined)===(contract===undefined))throw new Error("Supply exactly one oracle or contract");
      const report=contract===undefined?
        verifyBehavior(baseline.graph,current.graph,oracle,baselineReceipt,candidateReceipt):
        verifyContract(baseline.graph,current.graph,contract,baselineReceipt,candidateReceipt);
      const failing=report.cases.filter(c=>c.baselineStatus!=="passed"||c.candidateStatus!=="passed");
      return {schema:report.schema,baseline:report.before,current:report.after,status:report.status,
        caseCount:report.cases.length,failureCount:report.failures.length,missingCount:report.missing.length,
        problems:page(failing,offset,limit),compilerErrors:page(report.compilerErrors,0,limit),
        ...(report.planHash?{planHash:report.planHash}:{}),scope:report.scope};
    }
  };
  // Do not let in-process consumers mutate a retained snapshot through a
  // returned diagnostics array, source fact or comparison result.
  return Object.freeze(Object.fromEntries(Object.entries(api).map(([name,fn])=>
    [name,(...args)=>{
      const result=fn(...args);
      return result instanceof Promise?result.then(clone):clone(result);
    }])));
}

// Consolidated R6: agent-index.mjs
// Immutable source and semantic index for a single analyzed version.
// The resident agent session owns this index; it does not re-read mutable
// source files when serving evidence from a pinned snapshot.

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const clip=(s,n=320)=>typeof s==="string"&&s.length>n?s.slice(0,n)+"…":s;
export function page(items,offset=0,limit=20) {
  if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>100)
    throw new Error("Invalid page; limit must be 1..100");
  return {total:items.length,offset,items:items.slice(offset,offset+limit),
    nextOffset:offset+limit<items.length?offset+limit:null};
}
export function compactNode(n) {
  return {id:n.id,name:clip(n.name),category:n.category,file:n.file,line:n.line,column:n.column,
    start:n.start,end:n.end,...(n.owner===undefined?{}:{owner:n.owner}),
    ...(n.component===undefined?{}:{component:n.component}),...(n.type===undefined?{}:{type:clip(n.type)})};
}
const position=e=>({file:e.file,line:e.line,column:e.column,start:e.start,end:e.end});
function compactEdge(e) {
  return {kind:e.kind,certainty:e.certainty,evidence:e.evidence.slice(0,2).map(position),
    evidenceCount:e.evidence.length};
}
const observed=e=>({owner:e.owner,kind:e.kind,detail:clip(e.detail),...position(e)});
const portInfo=p=>({id:p.id,owner:p.owner,kind:p.kind,name:clip(p.name),...position(p)});
const nodeSort=(a,b)=>cmp(a.file,b.file)||a.start-b.start||cmp(a.id,b.id);
function budget(depth,limit) {
  if(!Number.isSafeInteger(depth)||depth<0||depth>8||!Number.isSafeInteger(limit)||limit<1||limit>100)
    throw new Error("Invalid context budget; depth must be 0..8 and limit 1..100");
}
// One context budget and response shape for search and change evidence.
export function bundleContexts(items,options,describe) {
  if(!options||typeof options!=="object"||Array.isArray(options)||
     Object.keys(options).some(k=>!["count","depth","limit","sourceChars"].includes(k)))
    throw new Error("Invalid context options");
  const {count=1,depth=2,limit=12,sourceChars=1500}=options;
  if(!Number.isSafeInteger(count)||count<1||count>5)
    throw new Error("Invalid context count; expected 1..5");
  budget(depth,limit);
  if(!Number.isSafeInteger(sourceChars)||sourceChars<0||sourceChars>16000)
    throw new Error("Invalid source character budget");
  const contexts=items.slice(0,count).map(n=>describe({id:n.id,depth,limit,sourceChars}));
  return {contexts,contextRemaining:items.length-contexts.length};
}
export function createAgentIndex({graph,sources=new Map(),access}){
  if(!access){
    assertSnapshot(graph);
    const hashes=new Map(graph.inputs.filter(i=>i.kind==="source").map(i=>[i.file,i.hash]));
    const texts=new Map();
    for(const [file,text] of sources){
      if(typeof text!=="string"||hashes.get(file)!==digest(text))
        throw new Error("Invalid captured source: "+file);
      texts.set(file,text);
    }
    access=residentSnapshotAccess(graph,texts);
  }
  const {snapshotHash,relations,hasFlow,summary}=access;
  const select=(collection,field,key)=>access.select(collection,field,key);
  const graphIndex=createTraversalIndex(null,{select:(field,key)=>select("edges",field,key)});
  const flowIndex=hasFlow?createTraversalIndex(null,{select:(field,key)=>select("flow.edges",field,key)}):null;
  const node=id=>{
    const found=select("nodes","id",id)[0];
    if(!found)throw new Error("Node absent from pinned snapshot: "+id);
    return found;
  };
  const owned=(collection,id)=>select(collection,"owner",id);
  const children=id=>owned("nodes",id).slice().sort(nodeSort);
  let ordered,materialized,sourceTexts;
  const fullGraph=()=>materialized??=access.materialize();
  const fullSources=()=>sourceTexts??=access.sources();
  function readSource({file,start=0,end,maxChars=4000}) {
    if(!access.hasSource(file))throw new Error("Source text unavailable in pinned snapshot: "+file);
    const text=access.source(file);
    if(!Number.isSafeInteger(start)||start<0||start>text.length||
      (end!==undefined&&(!Number.isSafeInteger(end)||end<start||end>text.length))||
      !Number.isSafeInteger(maxChars)||maxChars<1||maxChars>16000)throw new Error("Invalid source range");
    const requestedEnd=end??text.length;
    let stop=Math.min(requestedEnd,start+maxChars);
    // Do not split a UTF-16 surrogate pair at a page boundary.
    if(stop<requestedEnd&&stop>start&&/[\uD800-\uDBFF]/.test(text[stop-1])&&
      /[\uDC00-\uDFFF]/.test(text[stop])) {
      if(stop-start===1)stop++;
      else stop--;
    }
    return {snapshot:snapshotHash,file,hash:access.sourceHash(file),start,end:stop,
      requestedEnd,length:text.length,text:text.slice(start,stop),nextStart:stop<requestedEnd?stop:null};
  }
  function find({query="",file,line,column,category,match="exact",offset=0,limit=20,context:contextOptions}) {
    if(typeof query!=="string"||!["exact","prefix","contains"].includes(match))
      throw new Error("Invalid symbol query");
    let candidates=file!==undefined?select("nodes","file",file).slice().sort(nodeSort):
      query&&match==="exact"?select("nodes","name",query).slice().sort(nodeSort):
      (ordered??=access.all("nodes").slice().sort(nodeSort));
    if(line!==undefined||column!==undefined) {
      if(typeof file!=="string"||!file)throw new Error("Source position requires a file");
      candidates=_r6SrcFocus(candidates,line,column);
    }
    if(query)candidates=candidates.filter(n=>match==="exact"?n.name===query:
      match==="prefix"?n.name.startsWith(query):n.name.includes(query));
    if(category!==undefined)candidates=candidates.filter(n=>n.category===category);
    const result=page(candidates,offset,limit);
    const items=result.items.map(compactNode);
    const response={snapshot:snapshotHash,query,file,line,column,match,...result,items};
    if(contextOptions!==undefined)Object.assign(response,bundleContexts(items,contextOptions,context));
    return response;
  }
  function context({id,depth=2,limit=20,sourceChars=2400}) {
    budget(depth,limit);
    if(!Number.isSafeInteger(sourceChars)||sourceChars<0||sourceChars>16000)
      throw new Error("Invalid source character budget");
    const focus=node(id);
    // Expand lexical children to include local declarations and their effects.
    // Traverse semantic edges separately so reaching a parent file does not
    // silently widen the entire query to every unrelated sibling declaration.
    const scope=graphIndex.walk([id],"dependencies",{kinds:["contains"],maxNodes:limit+1});
    const seeds=[...scope.reached.keys()];
    const describe=direction=>{
      const result=graphIndex.walk(seeds,direction,{maxDepth:depth,maxNodes:seeds.length+limit,kinds:relations});
      return {truncated:result.truncated,items:[...result.reached.values()].filter(r=>r.distance>0)
        .map(r=>({node:compactNode(node(r.id)),distance:r.distance,via:r.via,edge:compactEdge(r.edge)}))};
    };
    const relatedFacts=[...new Map(seeds.flatMap(id=>owned("interfaces.facts",id)).map(f=>[f.id,f])).values()];
    const links=[...new Map(relatedFacts.flatMap(f=>select("interfaces.links","endpoint",f.id)).map(l=>[l.consumer,l])).values()];
    const checks=[...new Map(relatedFacts.flatMap(f=>select("interfaces.checks","endpoint",f.id)).map(c=>[c.consumer+":"+c.provider,c])).values()];
    const selectedPorts=seeds.flatMap(id=>owned("flow.ports",id)),lexicalChildren=children(id);
    return {snapshot:snapshotHash,focus:compactNode(focus),scopeTruncated:scope.truncated,
      children:page(lexicalChildren,0,limit).items.map(compactNode),
      childCount:lexicalChildren.length,dependencies:describe("dependencies"),dependents:describe("dependents"),
      effects:page(seeds.flatMap(id=>owned("effects",id)).map(observed),0,limit),
      boundaries:page(seeds.flatMap(id=>[...owned("boundaries",id),...owned("flow.boundaries",id)]).map(observed),0,limit),
      valuePorts:page(selectedPorts.map(portInfo),0,limit),
      interfaces:{facts:page(relatedFacts.map(f=>({id:f.id,role:f.role,protocol:f.protocol,
        method:f.method,address:clip(f.address),...position(f)})),0,limit),
        links:page(links.map(l=>({consumer:l.consumer,status:l.status,target:l.target,
          providerCount:l.providers.length,providers:l.providers.slice(0,limit)})),0,limit),
        checks:page(checks.map(c=>({consumer:c.consumer,provider:c.provider,status:c.status,
          issueCount:c.issues.length,issues:c.issues.slice(0,limit)})),0,limit)},
      ...(sourceChars&&access.hasSource(focus.file)?{source:readSource({
        file:focus.file,start:focus.start,end:focus.end,maxChars:sourceChars})}:{}),
      scope:"Pinned static observations; bounded results and unresolved behavior are not proof of independence."};
  }
  function trace({port,direction="forward",depth=4,limit=30}) {
    budget(depth,limit);
    if(!flowIndex||!select("flow.ports","id",port).length)throw new Error("Value-flow port absent from pinned snapshot");
    if(!["forward","backward"].includes(direction))throw new Error("Invalid flow direction");
    const result=flowIndex.walk([port],direction==="forward"?"dependencies":"dependents",
      {maxDepth:depth,maxNodes:limit});
    return {snapshot:snapshotHash,status:"candidate",direction,truncated:result.truncated,
      items:[...result.reached.values()].map(r=>{
        const p=select("flow.ports","id",r.id)[0];
        return {port:portInfo(p),owner:compactNode(node(p.owner)),distance:r.distance,
          ...(r.edge?{via:r.via,edge:compactEdge(r.edge)}:{})};
      }),projectBoundaryCount:summary.flowBoundaries};
  }
  // The migration frontend shares this exact captured source version.
  // Cache the complete inventory at most once per snapshot; file-scoped
  // inventories are built on demand rather than retaining duplicate graphs.
  let migrationInventory;
  let migrationWorkspace;
  const pinnedMigration=()=>migrationWorkspace??=createMigrationWorkspace({graph:fullGraph(),sources:fullSources()});
  function migrationPlan({file,offset=0,limit=20}={}){
    const workspace=pinnedMigration();
    const report=file===undefined?(migrationInventory??=planMigration({graph:fullGraph(),sources:fullSources()},{migrationWorkspace:workspace})):
      planMigration({graph:fullGraph(),sources:fullSources()},{file,migrationWorkspace:workspace});
    const {entries,unavailable,receiptHash,...summary}=report;
    return {...summary,planHash:receiptHash,...page(entries,offset,limit),
      unavailable:page(unavailable,offset,limit)};
  }
  function migrationPreview({id,cases}){
    const n=node(id);
    return previewPinnedMigration({node:n,source:access.source(n.file),
      sourceHash:access.sourceHash(n.file),snapshot:snapshotHash,migrationWorkspace:pinnedMigration()},{cases});
  }
  return Object.freeze({get graph(){return fullGraph();},access,snapshotHash,summary,
    find,context,trace,readSource,migrationPlan,migrationPreview,sourceCount:summary.capturedSources});
}

