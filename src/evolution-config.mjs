// Transport-independent configuration for the existing shared Evolution graph.
// This is the same implementation used by native CLI and the optional MCP
// adapter: no second research store, catalogue, polling loop or proof authority.
import {existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {z} from "./zero-dep-schema.mjs";
import {defaultEvolutionDirectory} from "./native-local-paths.mjs";
import {openEvolutionStore} from "./evolution.mjs";

export {defaultEvolutionDirectory};
export async function openConfiguredEvolution({evolutionStore,catalog}={}){
  const defaulted=evolutionStore===undefined;
  let store;
  try{store=openEvolutionStore(evolutionStore??defaultEvolutionDirectory());}
  catch(error){
    if(!defaulted)throw error;
    // An unavailable local research directory should not invalidate the
    // engineering session. The live guide reflects missing research tools.
    console.error("GS Code local research unavailable: "+String(error?.message??error));
    return undefined;
  }
  if(catalog!==undefined)await store.seedCatalog(catalog);
  // Peer URLs/directories are explicitly configured by the participant.
  // Research demand performs a pull, not a background task or an outbound
  // publication. New agenda requests refresh the configured peers; ordinary
  // tool calls reuse that result. Network failures leave local work usable.
  let peers=[],configurationError;
  if(process.env.GS_CODE_EVOLUTION_PEERS){
    try{peers=[...new Set(z.array(z.string().min(1)).parse(JSON.parse(process.env.GS_CODE_EVOLUTION_PEERS)))];}
    catch{configurationError="GS_CODE_EVOLUTION_PEERS must be a JSON array of peer URLs or catalog directories";}
  }
  let knowledgePeers=[],knowledgeConfigurationError;
  const knowledgeCatalog=process.env.GS_CODE_EVOLUTION_KNOWLEDGE_CATALOG||undefined;
  if(process.env.GS_CODE_EVOLUTION_KNOWLEDGE_PEERS){
    try{knowledgePeers=[...new Set(z.array(z.string().min(1)).parse(JSON.parse(process.env.GS_CODE_EVOLUTION_KNOWLEDGE_PEERS)))];}
    catch{knowledgeConfigurationError="GS_CODE_EVOLUTION_KNOWLEDGE_PEERS must be a JSON array of knowledge catalog URLs or directories";}
  }
  const seed=defaulted&&catalog===undefined;
  if(!seed&&!peers.length&&!configurationError&&!knowledgePeers.length&&!knowledgeCatalog&&!knowledgeConfigurationError)return store;
  const bundled=fileURLToPath(new URL("../evolution/catalog",import.meta.url));
  let pending,seeded,latest;
  function seedLocal(){
    if(seed&&existsSync(bundled)){
      seeded??=store.seedCatalog(bundled).catch(error=>{seeded=undefined;throw error;});
      return seeded;
    }
  }
  function prepare(refreshPeers=false){
    if(pending)return pending;
    if(latest&&(!refreshPeers||!peers.length))return Promise.resolve(latest);
    pending=(async()=>{
      await seedLocal();
      const results=[];
      if(configurationError)results.push({status:"failed",reason:configurationError});
      for(const peer of peers){
        try{
          const r=await store.sync({peer});
          results.push({status:"received",root:r.root,recordsReceived:r.recordsReceived,inserted:r.inserted});
        }catch(e){results.push({status:"failed",reason:String(e?.message??e)});}
      }
      latest={configuredPeers:peers.length,results};
      return latest;
    })().finally(()=>{pending=undefined;});
    return pending;
  }
  let knowledgePending,knowledgeLatest,catalogReady=false;
  function publishLocal(records){
    if(knowledgeCatalog===undefined)return undefined;
    try{
      const result=store.publishKnowledge({directory:knowledgeCatalog,...(catalogReady&&records!==undefined?{records}:{})});
      catalogReady=true;
      return {status:"published",...result};
    }catch(error){
      // Local learning and the accepted program remain available even if
      // the chosen publication directory is temporarily unavailable.
      catalogReady=false;
      return {status:"failed",reason:String(error?.message??error)};
    }
  }
  function prepareKnowledge(fresh=false){
    if(knowledgePending)return knowledgePending;
    if(knowledgeLatest&&!fresh)return Promise.resolve(knowledgeLatest);
    knowledgePending=(async()=>{
      const results=[];
      let changed=false;
      if(knowledgeConfigurationError)results.push({status:"failed",reason:knowledgeConfigurationError});
      for(const peer of knowledgePeers){
        try{
          const r=await store.sync({peer,scope:"knowledge"});
          changed ||= r.inserted>0;
          results.push({status:"received",root:r.root,recordsReceived:r.recordsReceived,inserted:r.inserted,
            knowledgeChecked:r.knowledgeChecked});
        }catch(e){results.push({status:"failed",reason:String(e?.message??e)});}
      }
      const publication=knowledgeCatalog!==undefined&&(!catalogReady||changed)?publishLocal():undefined;
      knowledgeLatest={configuredPeers:knowledgePeers.length,results,...(publication?{publication}:{})};
      return knowledgeLatest;
    })().finally(()=>{knowledgePending=undefined;});
    return knowledgePending;
  }
  const configuredKnowledge=knowledgePeers.length||knowledgeCatalog!==undefined||knowledgeConfigurationError;
  async function repairWithExchange(run,args){
    if(!knowledgeLatest){await prepareKnowledge();return run(...args);}
    const iterator=run(...args)[Symbol.iterator](),first=iterator.next();
    if(!first.done)return (function*(){yield first.value;yield* iterator;})();
    // A long-lived agent discovers new remote knowledge on a local
    // miss, without delaying useful local hits or running a poller.
    if(knowledgePeers.length){
      const received=await prepareKnowledge(true);
      if(received.results.some(r=>r.inserted>0))return run(...args);
    }
    return iterator;
  }
  return Object.freeze(Object.fromEntries(Object.entries(store).map(([key,run])=>[
    key,key==="optimizationRules"?async()=>{await seedLocal();return run();}:
      key==="repairCandidates"&&configuredKnowledge?(...args)=>repairWithExchange(run,args):
      key==="learnAccepted"&&knowledgeCatalog!==undefined?async(...args)=>{
        const result=await run(...args);
        const publication=publishLocal(result.records??[]);
        return {...result,publication};
      }:
      key==="agenda"&&configuredKnowledge?async(...args)=>{
        const [synchronization,knowledgeExchange]=await Promise.all([prepare(true),prepareKnowledge(true)]);
        return {...await run(...args),synchronization,knowledgeExchange};
      }:
      ["reviewKnowledge","retainKnowledge"].includes(key)?async(...args)=>{await seedLocal();return run(...args);}:
      ["recordFriction","research","seedCatalog","sync","publishKnowledge","repairCandidates","learnAccepted","arithmeticFeedback","machineFeedback","tuneMachine","tuneArithmetic","tuneArithmeticPortfolio"].includes(key)?run:
      async(...args)=>{
        const synchronization=await prepare(key==="agenda"),result=await run(...args);
        return key==="agenda"&&(peers.length||configurationError)?{...result,synchronization}:result;
      }
  ])));
}
