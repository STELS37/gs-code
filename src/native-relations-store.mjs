// Persistent relations use the native revision journal and the exact same
// sparse transaction engine as the in-memory session. Derived data is a
// disposable materialization, not a second durable source of truth.
import {compileNativeRelations,createNativeRelations} from "./native-relations.mjs";
import {openNativeJournal,NativeJournalConflict} from "./native-journal.mjs";
import {hashObject} from "./snapshot.mjs";
import {nativeArguments} from "./native-language.mjs";
import {encodeNativeValue} from "./native-values.mjs";

const envelopeSchema="gs-code/native-relation-baseline-v2";
const upgradeSchema="gs-code/native-relation-model-upgrade-v1";
const encodeDefault=(field,value)=>encodeNativeValue(nativeArguments({parameters:[field]},{[field.name]:value}).get(field.name));
// An additive schema change is a typed transformation, not a second
// copy of the database. Existing keys and fields retain their identity;
// new columns have explicit canonical defaults, new relations are empty.
function evolveBase(previous,next,base,defaults){
  if(!defaults||typeof defaults!=="object"||Array.isArray(defaults))throw new Error("Invalid relation evolution defaults");
  const old=new Map(previous.relations.map(r=>[r.name,r]));
  const normalized=Object.create(null),initial=Object.create(null);
  for(const r of next.relations){
    const prior=old.get(r.name);
    const supplied=Object.hasOwn(defaults,r.name)?defaults[r.name]:{};
    if(!supplied||typeof supplied!=="object"||Array.isArray(supplied))throw new Error("Invalid relation field defaults");
    if(!prior){
      if(Object.keys(supplied).length)throw new Error("Defaults for new empty relation are not required");
      initial[r.name]=[];continue;
    }
    old.delete(r.name);
    if(JSON.stringify(prior.key)!==JSON.stringify(r.key))throw new Error("Relation key transformation requires explicit migration");
    const fields=new Map(r.fields.map(f=>[f.name,f]));
    for(const field of prior.fields){
      if(fields.get(field.name)?.type!==field.type)throw new Error("Relation field transformation requires explicit migration");
      fields.delete(field.name);
    }
    const additions=Object.fromEntries([...fields].map(([name,field])=>{
      if(!Object.hasOwn(supplied,name))throw new Error("Missing relation evolution default "+r.name+"."+name);
      return [name,encodeDefault(field,supplied[name])];
    }));
    if(Object.keys(supplied).some(name=>!fields.has(name)))throw new Error("Unexpected relation evolution default "+r.name);
    if(Object.keys(additions).length)normalized[r.name]=additions;
    initial[r.name]=(base[r.name]??[]).map(row=>({...row,...additions}));
  }
  if(old.size)throw new Error("Relation removal requires explicit migration");
  if(Object.keys(defaults).some(name=>!next.relations.some(r=>r.name===name)))throw new Error("Unknown relation evolution default");
  return {initial,defaults:normalized};
}
export function openNativeRelationsStore(directory,input,{initial,residency,resources,lineage,publisher,computation="exact"}={}){
  const model=compileNativeRelations(input),evolving=lineage!==undefined;
  if(evolving&&(typeof lineage!=="string"||!lineage))throw new Error("Native relation lineage required");
  const identity=evolving?hashObject({schema:envelopeSchema,lineage}):model.modelHash;
  const envelope=(m,base)=>evolving?{schema:envelopeSchema,model:m,base}:base;
  const seed=initial===undefined?undefined:createNativeRelations(model,{initial,residency,resources,computation});
  const journal=openNativeJournal(directory,{kind:"relations",identity,publisher,
    initial:seed?envelope(model,seed.exportBase()):undefined});
  let checkpoint=journal.latestCheckpoint(),genesisPayload=journal.takeGenesisPayload();
  let head=checkpoint?.head??journal.genesis;
  const payload=checkpoint?.payload??genesisPayload;
  if(evolving&&payload?.schema!==envelopeSchema)throw new Error("Invalid relation lineage baseline");
  let activeModel=evolving?compileNativeRelations(payload.model):model;
  let engine=!evolving&&!checkpoint&&seed?seed:createNativeRelations(activeModel,{
    initial:evolving?payload.base:payload,initialRevision:head.revision,residency,resources,computation});
  checkpoint=undefined;genesisPayload=undefined;
  let poisoned=false;
  function refresh(){
    if(poisoned)throw new Error("Native relation store requires reopening");
    let replayed=0;
    try{
      for(let entry=journal.next(head);entry;entry=journal.next(head)){
        if(entry.payload?.expectedRevision!==head.revision)throw new Error("Invalid durable relation transaction");
        if(evolving&&entry.payload.modelUpgrade?.schema===upgradeSchema){
          const upgrade=entry.payload.modelUpgrade;
          if(upgrade.previous!==activeModel.modelHash)throw new Error("Native relation model lineage mismatch");
          const next=compileNativeRelations(upgrade.model);
          const candidate=evolveBase(activeModel,next,engine.exportBase(),upgrade.defaults);
          if(hashObject(candidate.defaults)!==hashObject(upgrade.defaults))
            throw new Error("Noncanonical relation evolution defaults");
          engine=createNativeRelations(next,{initial:candidate.initial,initialRevision:entry.revision,residency,resources,computation});
          activeModel=next;
        }else{
          const result=engine.apply({...entry.payload,limit:0});
          if(!result.changed||result.revision!==entry.revision)throw new Error("Durable relation transaction replay mismatch");
        }
        head=journal.cursor(entry);replayed++;
      }
      // A reader can observe another process's link before its directory
      // fsync. Ensure that observed prefix is durable before returning it.
      if(replayed)journal.sync();
    }catch(error){poisoned=true;throw error;}
    if(activeModel.modelHash!==model.modelHash)
      throw new Error("GS relation executable model changed; reopen with "+activeModel.modelHash);
    return replayed;
  }
  refresh();
  const attach=(result,replayed)=>({...result,headHash:head.recordHash,replayed});
  return Object.freeze({
    model,durable:true,
    describe(options){const replayed=refresh();return {...attach(engine.describe(options),replayed),
      storage:{kind:evolving?"native-journal-v2":"native-journal-v1",genesis:journal.genesis.recordHash,
        ...(evolving?{lineage,identity}:{})}};},
    query(request){const replayed=refresh();return attach(engine.query(request),replayed);},
    storageStats(){const replayed=refresh();return attach(engine.storageStats(),replayed);},
    residencyStats(){const replayed=refresh();return attach(engine.residencyStats(),replayed);},
    primaryStorageStats(){refresh();return engine.primaryStorageStats();},
    primaryMemoryStats(){refresh();return engine.primaryMemoryStats();},
    primaryPlacementStats(){refresh();return engine.primaryPlacementStats();},
    primaryRootStats(){refresh();return engine.primaryRootStats();},
    computationStats(){refresh();return engine.computationStats();},
    preview(request){const replayed=refresh();return attach(engine.preview(request),replayed);},
    apply(request){
      let replayed=refresh(),rebases=0;
      const guarded=(Object.hasOwn(request??{},"guards")||Object.hasOwn(request??{},"operation"))&&!Object.hasOwn(request,"expectedRevision");
      for(;;){
        let published,attempted=false;
        try{
          const result=engine.apply(request,payload=>{
            attempted=true;published=journal.append(head,payload);
          });
          if(published)head=journal.cursor(published);
          return {...attach(result,replayed),...(guarded?{rebases}:{})};
        }catch(error){
          if(error instanceof NativeJournalConflict){
            replayed+=refresh();
            // The failed append did not publish. A guarded transaction can
            // re-evaluate its observations at the new head; a strict global
            // revision request retains its old conflict behavior.
            if(guarded&&rebases<16){rebases++;continue;}
            throw new Error("GS relations revision conflict; current revision "+head.revision,{cause:error});
          }
          // No attempt means normal input validation failed. Once durable
          // publication was attempted an IO error may be ambiguous.
          if(attempted)poisoned=true;
          throw error;
        }
      }
    },
    upgrade(input,{expectedRevision,defaults={}}={}){
      if(!evolving)throw new Error("Relation model upgrade requires a lineage store");
      refresh();
      if(expectedRevision!==head.revision)throw new Error("GS relations revision conflict; current revision "+head.revision);
      const next=compileNativeRelations(input),previous=activeModel.modelHash;
      const transformed=evolveBase(activeModel,next,engine.exportBase(),defaults);
      if(next.modelHash===previous)return {changed:false,revision:head.revision,modelHash:previous,headHash:head.recordHash};
      const candidate=createNativeRelations(next,{initial:transformed.initial,initialRevision:head.revision+1,residency,resources,computation});
      let published;
      try{
        published=journal.append(head,{expectedRevision:head.revision,modelUpgrade:{schema:upgradeSchema,
          previous,model:next,defaults:transformed.defaults}});
      }catch(error){
        if(error instanceof NativeJournalConflict)
          throw new Error("GS relation model upgrade revision conflict",{cause:error});
        poisoned=true;throw error;
      }
      head=journal.cursor(published);engine=candidate;activeModel=next;
      return {changed:true,revision:head.revision,previousModelHash:previous,
        modelHash:next.modelHash,headHash:head.recordHash};
    },
    changes({afterRevision,throughRevision,limit=32,includeChanges=false,relations}){
      if(!Number.isSafeInteger(afterRevision)||afterRevision<0||
        throughRevision!==undefined&&(!Number.isSafeInteger(throughRevision)||throughRevision<afterRevision)||
        !Number.isSafeInteger(limit)||limit<0||typeof includeChanges!=="boolean")
        throw new Error("Invalid native change cursor");
      if(relations!==undefined&&(!Array.isArray(relations)||relations.some(name=>!model.relations.some(r=>r.name===name))))
        throw new Error("Unknown base relation in change filter");
      const replayed=refresh();
      if(afterRevision>head.revision||throughRevision!==undefined&&throughRevision>head.revision)
        throw new Error("Change cursor is ahead of durable revision");
      // A fixed upper bound gives every page of a replay the same
      // immutable journal prefix even when another process commits.
      let target=head;
      if(throughRevision!==undefined&&throughRevision!==head.revision){
        const entry=throughRevision===0?journal.genesis:journal.read(throughRevision);
        if(!entry)throw new Error("Missing durable change boundary");
        target=journal.cursor(entry);
      }
      const selected=relations===undefined?undefined:new Set(relations),transactions=[];
      let cursor=afterRevision;
      if(limit&&cursor<target.revision){
        let previous=cursor===0?journal.genesis:journal.read(cursor);
        if(!previous)throw new Error("Missing durable change cursor");
        for(;cursor<target.revision&&transactions.length<limit;){
          const entry=journal.next(previous);
          if(!entry)throw new Error("Missing durable change entry");
          const rawChanges=entry.payload.changes??[];
          const changes=rawChanges.filter(c=>!selected||selected.has(c.relation));
          const counts=new Map();
          for(const c of changes)counts.set(c.relation,(counts.get(c.relation)??0)+1);
          transactions.push({revision:entry.revision,headHash:entry.recordHash,previousHash:entry.previous,
            totalChanges:rawChanges.length,matchedChanges:changes.length,counts:Object.fromEntries(counts),
            ...(entry.payload.modelUpgrade?{modelTransition:{previous:entry.payload.modelUpgrade.previous,
              next:entry.payload.modelUpgrade.model.modelHash}}:{}),
            ...(includeChanges?{changes}: {})});
          cursor=entry.revision;previous=entry;
        }
      }
      return {schema:"gs-code/native-relation-history-v1",modelHash:model.modelHash,revision:target.revision,
        headHash:target.recordHash,afterRevision,nextAfterRevision:cursor,remaining:target.revision-cursor,
        transactions,replayed};
    },
    checkpoint(){
      const replayed=refresh(),result=journal.checkpoint(head,envelope(activeModel,engine.exportBase()));
      return {schema:"gs-code/native-relations-checkpoint-v1",...result,replayed};
    }
  });
}
