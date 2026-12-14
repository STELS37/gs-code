// Shared recovery protocol for immutable, derived journal indexes.
import {deflateRawSync,inflateRawSync} from "node:zlib";
import {nativeJournalPackSize} from "./native-journal-pack.mjs";

const hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const natural=value=>Number.isSafeInteger(value)&&value>=0;
const fail=message=>{throw new Error("Native journal index "+message);};
// Use the journal's existing immutable checkpoint and physical-prefix
// digest. A checkpoint is written at a sealed boundary, not the moving
// partial tail: subsequent appends cannot invalidate an ordinary prefix.
// No successful logical commit depends on this optional maintenance.
export function createNativeJournalIndexRecovery(journal,{schema,enabled=true,autoCompact=true,
  minRecords=128,maxRatio=0.5}={}){
  if(typeof schema!=="string"||!schema||!natural(minRecords)||minRecords<1||!Number.isFinite(maxRatio)||maxRatio<=0)
    fail("invalid checkpoint configuration");
  let status,source,target,restored,checkpointRevision;
  function begin(restore,reset){
    let head=journal.genesis;
    if(!enabled)return head;
    try{
      const checkpoint=journal.latestCheckpoint();
      if(checkpoint){
        checkpointRevision=checkpoint.head.revision;
        const {payload}=checkpoint;
        if(payload?.schema!==schema||!hash(payload.sourceDigest)||!natural(payload.rawBytes)||
          payload.rawBytes<1||typeof payload.compressed!=="string")fail("invalid checkpoint envelope");
        const physical=journal.prefixDigest(checkpointRevision);
        if(physical.digest!==payload.sourceDigest)fail("checkpoint source digest mismatch");
        const raw=inflateRawSync(Buffer.from(payload.compressed,"base64"),{maxOutputLength:payload.rawBytes});
        if(raw.length!==payload.rawBytes)fail("checkpoint length mismatch");
        restore(raw,checkpointRevision);
        head=checkpoint.head;restored={revision:checkpointRevision,digest:physical.digest};
        status={status:"reused",revision:checkpointRevision,sourceBytes:physical.bytes,sourceFiles:physical.physicalFiles};
      }
    }catch(error){
      reset();status={status:"rejected",reason:String(error.message??error)};
    }
    target=autoCompact?Math.floor(journal.openedRevision/nativeJournalPackSize)*nativeJournalPackSize:journal.openedRevision;
    const minimum=Math.max(minRecords,Math.ceil(head.revision/2));
    if(target>=head.revision+minimum&&target>(checkpointRevision??-1)){
      try{source=journal.prefixDigest(target);}
      catch(error){status={...status,status:status?.status??"unavailable",maintenanceError:String(error.message??error)};}
    }
    return head;
  }
  function atRevision(head,encode){
    if(!source||head.revision!==target)return;
    const captured=source;source=undefined;
    try{
      // Genesis is read by openNativeJournal before the prefix capture.
      // Recheck its exact identity before certifying the replayed prefix.
      if(journal.read(0)?.recordHash!==journal.genesis.recordHash||
        journal.prefixDigest(target).digest!==captured.digest||
        restored&&journal.prefixDigest(restored.revision).digest!==restored.digest)
        fail("checkpoint source changed during replay");
      journal.sync();
      const raw=encode(),payload={schema,sourceDigest:captured.digest,rawBytes:raw.length,
        compressed:deflateRawSync(raw).toString("base64")};
      const estimate=Buffer.byteLength(JSON.stringify(payload))+512;
      if(estimate>captured.bytes*maxRatio){
        status={...status,status:status?.status??"not-beneficial",estimatedBytes:estimate,consideredRevision:target};return;
      }
      const result=journal.checkpoint(head,payload);
      if(!result.superseded)status={status:"created",revision:target,sourceBytes:captured.bytes,
        sourceFiles:captured.physicalFiles,checkpointBytes:journal.checkpointStorage().storedBytes};
    }catch(error){status={...status,status:status?.status??"unavailable",maintenanceError:String(error.message??error)};}
  }
  return Object.freeze({begin,atRevision,stats:()=>status});
}
