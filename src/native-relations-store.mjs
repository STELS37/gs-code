// Persistent relations use the native revision journal and the exact same
// sparse transaction engine as the in-memory session. Derived data is a
// disposable materialization, not a second durable source of truth.
import {compileNativeRelations,createNativeRelations} from "./native-relations.mjs";
import {openNativeJournal,NativeJournalConflict} from "./native-journal.mjs";
export function openNativeRelationsStore(directory,input,{initial,residency,resources}={}){
  const model=compileNativeRelations(input);
  const seed=initial===undefined?undefined:createNativeRelations(model,{initial,residency,resources});
  const journal=openNativeJournal(directory,{kind:"relations",identity:model.modelHash,
    initial:seed?.exportBase()});
  let checkpoint=journal.latestCheckpoint(),genesisPayload=journal.takeGenesisPayload();
  let head=checkpoint?.head??journal.genesis;
  const engine=checkpoint?createNativeRelations(model,{initial:checkpoint.payload,initialRevision:head.revision,residency,resources}):
    seed??createNativeRelations(model,{initial:genesisPayload,residency,resources});
  checkpoint=undefined;genesisPayload=undefined;
  let poisoned=false;
  function refresh(){
    if(poisoned)throw new Error("Native relation store requires reopening");
    let replayed=0;
    try{
      for(let entry=journal.next(head);entry;entry=journal.next(head)){
        if(entry.payload?.expectedRevision!==head.revision)throw new Error("Invalid durable relation transaction");
        const result=engine.apply({...entry.payload,limit:0});
        if(!result.changed||result.revision!==entry.revision)throw new Error("Durable relation transaction replay mismatch");
        head=journal.cursor(entry);replayed++;
      }
      // A reader can observe another process's link before its directory
      // fsync. Ensure that observed prefix is durable before returning it.
      if(replayed)journal.sync();
    }catch(error){poisoned=true;throw error;}
    return replayed;
  }
  refresh();
  const attach=(result,replayed)=>({...result,headHash:head.recordHash,replayed});
  return Object.freeze({
    model,durable:true,
    describe(options){const replayed=refresh();return {...attach(engine.describe(options),replayed),
      storage:{kind:"native-journal-v1",genesis:journal.genesis.recordHash}};},
    query(request){const replayed=refresh();return attach(engine.query(request),replayed);},
    storageStats(){const replayed=refresh();return attach(engine.storageStats(),replayed);},
    residencyStats(){const replayed=refresh();return attach(engine.residencyStats(),replayed);},
    preview(request){const replayed=refresh();return attach(engine.preview(request),replayed);},
    apply(request){
      const replayed=refresh();
      let published,attempted=false;
      try{
        const result=engine.apply(request,payload=>{
          attempted=true;published=journal.append(head,payload);
        });
        if(published)head=journal.cursor(published);
        return attach(result,replayed);
      }catch(error){
        if(error instanceof NativeJournalConflict){
          refresh();
          throw new Error("GS relations revision conflict; current revision "+head.revision,{cause:error});
        }
        // No attempt means normal input validation failed. Once durable
        // publication was attempted an IO error may be ambiguous.
        if(attempted)poisoned=true;
        throw error;
      }
    },
    changes({afterRevision,limit=32,includeChanges=false,relations}){
      if(!Number.isSafeInteger(afterRevision)||afterRevision<0||
        !Number.isSafeInteger(limit)||limit<0||typeof includeChanges!=="boolean")
        throw new Error("Invalid native change cursor");
      if(relations!==undefined&&(!Array.isArray(relations)||relations.some(name=>!model.relations.some(r=>r.name===name))))
        throw new Error("Unknown base relation in change filter");
      const replayed=refresh(),target=head;
      if(afterRevision>target.revision)throw new Error("Change cursor is ahead of durable revision");
      const selected=relations===undefined?undefined:new Set(relations),transactions=[];
      let cursor=afterRevision;
      if(limit&&cursor<target.revision){
        let previous=cursor===0?journal.genesis:journal.read(cursor);
        if(!previous)throw new Error("Missing durable change cursor");
        for(;cursor<target.revision&&transactions.length<limit;){
          const entry=journal.next(previous);
          if(!entry)throw new Error("Missing durable change entry");
          const changes=entry.payload.changes.filter(c=>!selected||selected.has(c.relation));
          const counts=new Map();
          for(const c of changes)counts.set(c.relation,(counts.get(c.relation)??0)+1);
          transactions.push({revision:entry.revision,headHash:entry.recordHash,previousHash:entry.previous,
            totalChanges:entry.payload.changes.length,matchedChanges:changes.length,counts:Object.fromEntries(counts),
            ...(includeChanges?{changes}: {})});
          cursor=entry.revision;previous=entry;
        }
      }
      return {schema:"gs-code/native-relation-history-v1",modelHash:model.modelHash,revision:target.revision,
        headHash:target.recordHash,afterRevision,nextAfterRevision:cursor,remaining:target.revision-cursor,
        transactions,replayed};
    },
    checkpoint(){
      const replayed=refresh(),result=journal.checkpoint(head,engine.exportBase());
      return {schema:"gs-code/native-relations-checkpoint-v1",...result,replayed};
    }
  });
}
