// Shared recovery protocol for immutable, derived journal indexes.
import {deflateRawSync,inflateRawSync} from "node:zlib";
import {nativeJournalPackSize,createNativeJournalFingerprintCache} from "./native-journal-pack.mjs";

const hash=value=>typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);
const natural=value=>Number.isSafeInteger(value)&&value>=0;
const fail=message=>{throw new Error("Native journal index "+message);};
// Use the journal's existing immutable checkpoint and physical-prefix
// digest. A checkpoint is written at a sealed boundary, not the moving
// partial tail: subsequent appends cannot invalidate an ordinary prefix.
// No successful logical commit depends on this optional maintenance.
export function createNativeJournalIndexRecovery(journal,{schema,enabled=true,autoCompact=true,
  minRecords=128,maxRatio=0.5,shared,baseHead=journal.genesis,baseRecords=0,throughRevision=journal.openedRevision,
  authenticateSource=false,sourceProofMinBytes=1024*1024}={}){
  if(typeof schema!=="string"||!schema||!natural(minRecords)||minRecords<1||!Number.isFinite(maxRatio)||maxRatio<=0||
    !natural(baseHead?.revision)||!hash(baseHead.recordHash)||!natural(baseRecords)||
    !natural(throughRevision)||throughRevision<baseHead.revision||!natural(sourceProofMinBytes))
    fail("invalid checkpoint configuration");
  const base=baseHead.revision?{revision:baseHead.revision,recordHash:baseHead.recordHash}:undefined,
    fingerprints=createNativeJournalFingerprintCache(),checks={passes:0,hashedBytes:0,reusedFiles:0,
      committedFiles:0,committedBytes:0},
    physicalDigest=(revision,captureProof=false,reuseCommitted=false)=>{
      const result=journal.prefixDigest(revision,{from:base?.revision??0,fingerprints,captureProof,reuseCommitted});
      checks.passes++;checks.hashedBytes+=result.hashedBytes;checks.reusedFiles+=result.reusedFiles;
      checks.committedFiles+=result.committedFiles??0;checks.committedBytes+=result.committedBytes??0;
      return result;
    },
    inGeneration=checkpoint=>checkpoint&&checkpoint.head.revision>=baseHead.revision&&
      checkpoint.head.revision<=throughRevision;
  let status,source,target,restored,checkpointRevision;
  function restoreCheckpoint(checkpoint,restore){
    const {payload}=checkpoint;
    if(payload?.schema!==schema||(base?
      payload.base?.revision!==base.revision||payload.base?.recordHash!==base.recordHash:payload.base!==undefined)||
      checkpoint.head.revision<baseHead.revision||!hash(payload.sourceDigest)||!natural(payload.rawBytes)||
      payload.rawBytes<1||(payload.shared!==undefined?
        !shared||payload.compressed!==undefined:typeof payload.compressed!=="string"))fail("invalid checkpoint envelope");
    let installed;
    try{
      // A published proof is a commitment to the exact source bytes
      // checked while building the index, not a filesystem timestamp.
      const physical=authenticateSource&&payload.sourceProof?
        (installed=journal.installSourceProof(payload.sourceProof,{from:base?.revision??0,
          through:checkpoint.head.revision,digest:payload.sourceDigest})).physical:
        physicalDigest(checkpoint.head.revision);
      if(physical.digest!==payload.sourceDigest)fail("checkpoint source digest mismatch");
      if(payload.shared!==undefined){
        const raw=shared.open(payload.shared,checkpoint.head.revision);
        try{restore(raw,checkpoint.head.revision);}
        catch(error){raw.reader.close();throw error;}
      }else{
        const raw=inflateRawSync(Buffer.from(payload.compressed,"base64"),{maxOutputLength:payload.rawBytes});
        if(raw.length!==payload.rawBytes)fail("checkpoint length mismatch");
        restore(raw,checkpoint.head.revision);
      }
      return {...physical,sourceMode:installed?"demand":"full"};
    }catch(error){installed?.rollback();throw error;}
  }
  function restorePrefix(throughRevision,restore){
    if(!enabled)return undefined;
    // A delayed consumer of the same derived index can reuse a durable
    // prefix without retaining its inflated snapshot in every process.
    try{
      const checkpoint=journal.latestCheckpoint();
      if(!checkpoint||checkpoint.head.revision<baseHead.revision||checkpoint.head.revision>throughRevision)return undefined;
      restoreCheckpoint(checkpoint,restore);
      return checkpoint.head.revision;
    }catch{return undefined;}
  }
  function begin(restore,reset){
    let head=baseHead;
    if(!enabled)return head;
    try{
      const checkpoint=journal.latestCheckpoint();
      if(inGeneration(checkpoint)){
        checkpointRevision=checkpoint.head.revision;
        const physical=restoreCheckpoint(checkpoint,restore);
        head=checkpoint.head;restored={revision:checkpointRevision,digest:physical.digest,sourceMode:physical.sourceMode};
        status={status:"reused",revision:checkpointRevision,sourceBytes:physical.bytes,sourceFiles:physical.physicalFiles,
          sourceMode:physical.sourceMode};
      }
    }catch(error){
      reset();status={status:"rejected",reason:String(error.message??error)};
    }
    target=Math.max(baseHead.revision,autoCompact?Math.floor(throughRevision/nativeJournalPackSize)*nativeJournalPackSize:throughRevision);
    const minimum=Math.max(minRecords,Math.ceil((baseRecords+head.revision-baseHead.revision)/2)),
      initialRetained=base&&!restored&&baseRecords+target-baseHead.revision>=minRecords;
    if((initialRetained||target>=head.revision+minimum)&&target>=head.revision&&target>(checkpointRevision??-1)){
      try{source=physicalDigest(target,authenticateSource,restored?.sourceMode==="demand");}
      catch(error){status={...status,status:status?.status??"unavailable",maintenanceError:String(error.message??error)};}
    }
    return head;
  }
  function atRevision(head,encode,adopt,{stageDirect}={}){
    if(!source||head.revision!==target)return;
    const captured=source;source=undefined;
    let direct,published;
    try{
      // Genesis is read by openNativeJournal before the prefix capture.
      // Recheck its exact identity before certifying the replayed prefix.
      if(journal.read(0)?.recordHash!==journal.genesis.recordHash||
        base&&journal.read(base.revision)?.recordHash!==base.recordHash||
        physicalDigest(target,false,!!captured.committedFiles).digest!==captured.digest||
        restored&&physicalDigest(restored.revision,false,!!captured.committedFiles).digest!==restored.digest)
        fail("checkpoint source changed during replay");
      journal.sync();
      const sourceProof=captured.bytes>=sourceProofMinBytes||captured.committedFiles?captured.proof:undefined,
        envelope=rawBytes=>({schema,sourceDigest:captured.digest,rawBytes,...(base?{base}:{}),
          ...(sourceProof?{sourceProof}:{})});
      let raw,staged,payload,estimate;
      const useShared=candidate=>{
        if(!candidate)return false;
        payload={...envelope(candidate.rawBytes??raw?.length),shared:candidate.descriptor};
        estimate=candidate.bytes+Buffer.byteLength(JSON.stringify(payload))+512;
        if(estimate>captured.bytes*maxRatio)return false;
        staged=candidate;return true;
      };
      direct=stageDirect?.(target,{acceptAttachment:candidate=>
        candidate.bytes+Buffer.byteLength(JSON.stringify({...envelope(candidate.rawBytes),shared:candidate.descriptor}))+512
          <=captured.bytes*maxRatio});
      if(!useShared(direct)){
        direct?.discard?.();
        raw=encode();
        // A direct candidate already established the exact file size.
        // If it was uneconomic, do not reconstruct that same file again.
        if(direct||!useShared(shared?.stage(raw,target))){
          payload={...envelope(raw.length),compressed:deflateRawSync(raw).toString("base64")};
          estimate=Buffer.byteLength(JSON.stringify(payload))+512;
        }
      }
      if(estimate>captured.bytes*maxRatio){
        status={...status,status:status?.status??"not-beneficial",estimatedBytes:estimate,consideredRevision:target};return;
      }
      published=staged?.publish({adopt:!!adopt});
      const result=journal.checkpoint(head,payload);
      if(!result.superseded){
        status={status:"created",revision:target,sourceBytes:captured.bytes,
          sourceFiles:captured.physicalFiles,checkpointBytes:journal.checkpointStorage().storedBytes,
          sourceMode:sourceProof?"committed":"full",
          ...(captured.committedFiles?{extension:{committedFiles:captured.committedFiles,
            committedBytes:captured.committedBytes,hashedBytes:captured.hashedBytes}}:{}),
          ...(staged?.metrics?{construction:staged.metrics}:{})};
        if(sourceProof)journal.installSourceProof(sourceProof,{from:base?.revision??0,through:target,digest:captured.digest});
        if(staged&&adopt){
          const opened=published??shared.open(staged.descriptor,target);
          published=undefined;
          try{adopt(opened.reader,opened);}
          catch(error){opened.reader.close();throw error;}
        }
      }
    }catch(error){status={...status,status:status?.status??"unavailable",maintenanceError:String(error.message??error)};}
    finally{
      // A derived attachment is optional maintenance. Its cleanup must
      // not change the outcome of the authoritative journal operation.
      try{published?.reader.close();direct?.discard?.();}
      catch(error){status={...status,status:status?.status??"unavailable",maintenanceError:String(error.message??error)};}
    }
  }
  return Object.freeze({begin,atRevision,restorePrefix,willBuild:()=>!!source,stats:()=>status&&{
    ...status,verification:{...checks,cachedFiles:fingerprints.size,
      ...(journal.sourceVerification?.()?{demand:journal.sourceVerification()}: {})}}});
}
