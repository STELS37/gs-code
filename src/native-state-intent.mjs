// Local filesystem intent rendezvous. Registration precedes observing the
// other side, so a collector seeing no writers cannot overlap publication.
// Distinct names avoid stale-lock deletion races. No wall-clock lease.
import {closeSync,openSync,readdirSync,readFileSync,readlinkSync,unlinkSync} from "node:fs";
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
const marker=/^(writer|collector)-([a-f0-9]{24})-([a-f0-9]{24})-([a-f0-9]{24})-(\d+)-(\d+|unknown)-([a-f0-9-]{36})$/;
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
export function acquireNativeStateIntent(directory,kind){
  if(kind!=="writer"&&kind!=="collector")throw new Error("Invalid native state intent");
  ensureDirectory(directory);
  const name=[kind,machine,boot,namespace,process.pid,start??"unknown",randomUUID()].join("-"),
    file=path.join(directory,name);
  closeSync(openSync(file,"wx",0o600));
  let retained=false,reaped=0;
  try{
    const active={writers:0,collectors:0};
    for(const entry of readdirSync(directory)){
      if(entry===name)continue;
      const m=marker.exec(entry);
      if(!m)continue;
      if(dead(m)){unlink(path.join(directory,entry));reaped++;continue;}
      if(m[1]==="writer")active.writers++;else active.collectors++;
    }
    // A second collector also declines. A writer may coexist with any
    // other writer: journal compare-and-swap remains the commit arbiter.
    if(active.collectors||kind==="collector"&&active.writers)return {status:"busy",...active,reaped};
    retained=true;
    let released=false;
    return {status:"acquired",reaped,release(){if(!released){released=true;unlink(file);}}};
  }finally{if(!retained)unlink(file);}
}
