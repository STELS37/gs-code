// Local filesystem intent rendezvous. Registration precedes observing the
// other side, so a collector seeing no writers cannot overlap publication.
// Distinct names avoid stale-lock deletion races. No wall-clock lease.
import {closeSync,openSync,readdirSync,readFileSync,readlinkSync,unlinkSync,writeFileSync,renameSync} from "node:fs";
import {hostname} from "node:os";
import {randomUUID} from "node:crypto";
import path from "node:path";
import {hashObject} from "./snapshot.mjs";
import {ensureDirectory} from "./native-journal.mjs";

const missing=error=>error?.code==="ENOENT";
const read=file=>{try{return readFileSync(file,"utf8").trim();}catch{return "";}};
const link=file=>{try{return readlinkSync(file);}catch{return "";}};
const fingerprint=value=>hashObject(value).slice(0,24);
const machine=fingerprint([process.platform,hostname(),read("/etc/machine-id")]),
  boot=fingerprint(read("/proc/sys/kernel/random/boot_id")),
  namespace=fingerprint(link("/proc/self/ns/pid"));
function processStart(pid){
  let stat;
  try{stat=readFileSync("/proc/"+pid+"/stat","utf8");}
  catch(error){if(missing(error))return null;return undefined;}
  const fields=stat.slice(stat.lastIndexOf(")")+2).split(" ");
  // /proc stat field 22, after the parenthesized command (field 2).
  return fields[0]==="Z"?null:/^\d+$/.test(fields[19])?fields[19]:undefined;
}
const linux=process.platform==="linux"&&!!read("/proc/sys/kernel/random/boot_id")&&!!link("/proc/self/ns/pid");
const start=linux?processStart(process.pid):"unknown";
const marker=/^(writer|collector|reader|pruner)-([a-f0-9]{24})-([a-f0-9]{24})-([a-f0-9]{24})-(\d+)-(\d+|unknown)-([a-f0-9-]{36})$/;
function dead(match){
  if(match[2]!==machine)return false;
  const pid=Number(match[5]);
  if(!Number.isSafeInteger(pid)||pid<1)return false;
  if(linux&&match[6]!=="unknown"){
    if(match[3]!==boot)return true;
    if(match[4]!==namespace)return false;
    const actual=processStart(pid);
    if(actual!==null)return actual!==undefined&&actual!==match[6];
    // A hidden /proc entry is not proof of process death. A live
    // or inaccessible PID remains active unless its start is known.
    try{process.kill(pid,0);return false;}
    catch(error){return error.code==="ESRCH";}
  }
  if(match[3]!==boot||match[4]!==namespace)return false;
  try{process.kill(pid,0);return false;}
  catch(error){return error.code==="ESRCH";}
}
function unlink(file){try{unlinkSync(file);}catch(error){if(!missing(error))throw error;}}
// A reader atomically publishes its journal cursor and immutable data
// roots. The previous manifest remains a valid superset during a refresh:
// newly observed roots originate in a retained root or a newer commit.
// Decimal-only reader markers remain valid conservative cursor pins.
const readerSchema="gs-code/native-state-reader-v1",
  detachedReaderSchema="gs-code/native-state-reader-detached-v1";
const revisionValid=n=>Number.isSafeInteger(n)&&n>=0;
function pinnedReader(file){
  try{
    const text=readFileSync(file,"utf8");
    if(text==="")return {pending:true};
    if(/^(0|[1-9][0-9]*)\n$/.test(text)){
      const revision=Number(text.trim());
      return revisionValid(revision)?{revision,roots:[]}:{invalid:true};
    }
    let value;
    try{value=JSON.parse(text);}catch{return {invalid:true};}
    if(!value||![readerSchema,detachedReaderSchema].includes(value.schema)||!revisionValid(value.revision)||
      !Array.isArray(value.roots)||value.roots.some(ref=>!ref||typeof ref!=="object"||
        typeof ref.hash!=="string"||!/^[a-f0-9]{64}$/.test(ref.hash)))return {invalid:true};
    return {revision:value.revision,roots:value.roots,detached:value.schema===detachedReaderSchema};
  }catch(error){if(missing(error))return null;throw error;}
}
export function acquireNativeStateIntent(directory,kind){
  if(!["writer","collector","reader","pruner"].includes(kind))throw new Error("Invalid native state intent");
  ensureDirectory(directory);
  const name=[kind,machine,boot,namespace,process.pid,start??"unknown",randomUUID()].join("-"),
    file=path.join(directory,name);
  closeSync(openSync(file,"wx",0o600));
  let retained=false,reaped=0;
  try{
    const active={writers:0,collectors:0,readers:0,pruners:0,pendingReaders:0};
    let oldestReader,invalidReaders=0,detachedReaders=0;
    const readerRoots=new Map();
    for(const entry of readdirSync(directory)){
      if(entry===name)continue;
      const staged=entry.startsWith(".stage-pin-"),m=marker.exec(staged?entry.slice(11):entry);
      if(!m)continue;
      if(staged){
        if(dead(m))unlink(path.join(directory,entry));
        continue;
      }
      const location=path.join(directory,entry);
      if(dead(m)){unlink(location);reaped++;continue;}
      if(m[1]==="reader"){
        // Only maintenance needs live root descriptors; normal writers
        // and readers never deserialize another reader's manifest.
        if(kind!=="pruner"&&kind!=="collector"){active.readers++;continue;}
        const pin=pinnedReader(location);
        if(pin===null)continue;
        active.readers++;
        if(pin.pending)active.pendingReaders++;
        else if(pin.invalid)invalidReaders++;
        else{
          if(pin.detached)detachedReaders++;
          else oldestReader=Math.min(oldestReader??pin.revision,pin.revision);
          for(const ref of pin.roots){
            const existing=readerRoots.get(ref.hash);
            if(existing&&hashObject(existing)!==hashObject(ref))invalidReaders++;
            else readerRoots.set(ref.hash,ref);
          }
        }
      }else active[m[1]+"s"]++;
    }
    // Registration precedes observing competitors. A new reader and a
    // pruner cannot both cross this rendezvous with an unknown pin.
    // Established readers can continue while their pinned roots survive.
    const busy=active.pruners||
      kind==="writer"&&active.collectors||
      kind==="collector"&&(active.collectors||active.writers||invalidReaders)||
      kind==="pruner"&&(active.collectors||active.writers||active.pendingReaders||invalidReaders);
    const report={...active,detachedReaders,...(oldestReader===undefined?{}:{oldestReader}),
      ...(invalidReaders?{invalidReaders}:{}),reaped};
    if(busy)return {status:"busy",...report};
    retained=true;
    let released=false,pinned=false,parked=false,resuming=false,lastRevision=-1,lastManifest;
    const stage=path.join(directory,".stage-pin-"+name);
    function publish(revision,roots,detached=false){
      if(released||!revisionValid(revision)||revision<lastRevision)
        throw new Error("Invalid native state reader pin");
      const text=roots===undefined?String(revision)+"\n":
        JSON.stringify({schema:detached?detachedReaderSchema:readerSchema,revision,roots})+"\n";
      if(text===lastManifest)return false;
      // Ephemeral process ownership, not a second durable business log.
      // A reader changing its manifest is either alive or reaped by the
      // existing process identity protocol. Rename exposes no partial pin.
      try{
        writeFileSync(stage,text,{flag:"wx",mode:0o600});
        renameSync(stage,file);
      }finally{unlink(stage);}
      lastRevision=revision;lastManifest=text;pinned=true;parked=detached;
      return true;
    }
    return {status:"acquired",...report,
      ...(kind==="collector"||kind==="pruner"?{readerRoots:[...readerRoots.values()]}:{}),
      ...(kind==="reader"?{
        pin(revision){
          if(pinned)throw new Error("Invalid native state reader pin");
          return publish(revision);
        },
        update(revision,roots){
          if(parked||!Array.isArray(roots))throw new Error("Invalid active native state reader roots");
          return publish(revision,roots);
        },
        detach(revision,roots){
          if(!pinned||resuming||!Array.isArray(roots))throw new Error("Invalid detached native state reader");
          return publish(revision,roots,true);
        },
        // Preserve the existing root manifest while a second, pending
        // intent rendezvouses with pruners. Its unknown cursor prevents
        // history retirement until the original marker is active again.
        resume(){
          if(released||!parked||resuming)throw new Error("Invalid native state reader resumption");
          const guard=acquireNativeStateIntent(directory,"reader");
          if(guard.status!=="acquired")return guard;
          resuming=true;
          let ended=false,activated=false;
          return {status:"acquired",
            activate(revision,roots){
              if(ended||activated||!Array.isArray(roots))throw new Error("Invalid native state reader activation");
              const changed=publish(revision,roots);
              activated=true;return changed;
            },
            release(){
              if(!ended){ended=true;resuming=false;guard.release();}
            }};
        }
      }:{}),release(){if(!released){released=true;unlink(file);unlink(stage);}}};
  }finally{if(!retained)unlink(file);}
}
