// Bounded, disposable semantic memo. Independent fixed-size shards permit
// atomic replacement without a database, lock service, or growing history.
// Cache loss (including a concurrent replacement) is a miss, never evidence.
import {openSync,closeSync,readFileSync,writeFileSync,renameSync,unlinkSync,lstatSync,fstatSync,readdirSync,constants} from "node:fs";
import {randomBytes} from "node:crypto";
import path from "node:path";
import {nativeResourceClient} from "./native-resources.mjs";

const count=32,hash=/^[a-f0-9]{64}$/,schema="gs-code/native-memo-pack-v1";
const missing=error=>error?.code==="ENOENT";
const slot=(namespace,key)=>(parseInt(namespace.slice(0,2),16)^parseInt(key.slice(0,2),16)^parseInt(key.slice(-2),16))&(count-1);
// Four physical packs per coordination group. The same semantic key
// always selects the same group, independent of the enclosing program.
export const nativeMemoGroup=(namespace,key)=>slot(namespace,key)&7;
const identity=(namespace,key)=>namespace+key;
const equalStamp=(a,b)=>a&&b&&a.ino===b.ino&&a.dev===b.dev&&a.size===b.size&&a.ctimeNs===b.ctimeNs&&a.mtimeNs===b.mtimeNs;
const privateRegular=s=>s.isFile()&&(!process.getuid||(s.uid===BigInt(process.getuid())&&(s.mode&0o077n)===0n));
export function openNativeMemo(directory,{maxEntries,maxBytes,maxValueBytes,resources}){
  if(!Number.isSafeInteger(maxEntries)||maxEntries<count||maxEntries%count||
    !Number.isSafeInteger(maxBytes)||maxBytes<count||maxBytes%count||
    !Number.isSafeInteger(maxValueBytes)||maxValueBytes<1||maxValueBytes>maxBytes/count)
    throw new Error("Invalid native memo capacity");
  const entryLimit=maxEntries/count,byteLimit=maxBytes/count;
  // A value is already serialized JSON. Quoting it again can at most double
  // its encoded bytes; metadata is bounded by fixed-size hexadecimal keys.
  const fileLimit=2*byteLimit+entryLimit*224+256;
  const shards=new Map();
  const fileFor=i=>path.join(directory,"memo-"+i.toString(16).padStart(2,"0")+".pack");
  let closed=false,readPass,residentBytes=0;
  const estimate=shard=>shard?256+2*shard.bytes+384*shard.rows.size:0;
  function removeShard(index){
    residentBytes-=estimate(shards.get(index));shards.delete(index);
    readPass?.delete(index);
  }
  function keepShard(index,shard){
    removeShard(index);shards.set(index,shard);residentBytes+=estimate(shard);
  }
  const resource=nativeResourceClient(resources,"proof-pack-decode",target=>{
    while(residentBytes>target&&shards.size)removeShard(shards.keys().next().value);
    return residentBytes;
  });
  function operation(run){
    return resource.run(()=>{try{return run();}finally{resource.update(residentBytes);}});
  }
  const ensure=()=>{if(closed)throw new Error("Native memo closed");};
  const empty=stamp=>({stamp,rows:new Map(),bytes:0,invalid:false});
  function parse(data,index,stamp){
    try{
      const pack=JSON.parse(data);
      if(!pack||pack.schema!==schema||!Array.isArray(pack.rows)||pack.rows.length>entryLimit)throw new Error();
      const result=empty(stamp);
      for(const row of pack.rows){
        if(!Array.isArray(row)||row.length!==4)throw new Error();
        const [namespace,key,body,tag]=row;
        if(typeof namespace!=="string"||!hash.test(namespace)||typeof key!=="string"||!hash.test(key)||
          slot(namespace,key)!==index||typeof body!=="string"||typeof tag!=="string"||!hash.test(tag))throw new Error();
        const bytes=Buffer.byteLength(body),id=identity(namespace,key);
        if(bytes>maxValueBytes||result.rows.has(id))throw new Error();
        result.rows.set(id,{namespace,key,body,tag,bytes});result.bytes+=bytes;
        if(result.bytes>byteLimit)throw new Error();
      }
      return result;
    }catch{return {...empty(stamp),invalid:true};}
  }
  function load(index){
    const file=fileFor(index);let stamp;
    try{stamp=lstatSync(file,{bigint:true});}
    catch(error){
      if(!missing(error))throw error;
      const result=empty();keepShard(index,result);return result;
    }
    const old=shards.get(index);
    if(equalStamp(old?.stamp,stamp)){shards.delete(index);shards.set(index,old);return old;}
    let result;
    if(!privateRegular(stamp)||stamp.size>BigInt(fileLimit))result={...empty(stamp),invalid:true};
    else{
      let fd;
      try{
        fd=openSync(file,constants.O_RDONLY|(constants.O_NOFOLLOW??0));
        const actual=fstatSync(fd,{bigint:true});
        result=!privateRegular(actual)||actual.size>BigInt(fileLimit)?{...empty(actual),invalid:true}:
          parse(readFileSync(fd,"utf8"),index,actual);
      }catch(error){
        if(!missing(error)&&error.code!=="ELOOP")throw error;
        result=missing(error)?empty():{...empty(stamp),invalid:true};
      }finally{if(fd!==undefined)closeSync(fd);}
    }
    keepShard(index,result);return result;
  }
  function save(index,rows){
    const file=fileFor(index),temporary=path.join(directory,".memo-stage-"+process.pid+"-"+randomBytes(10).toString("hex"));
    const data=JSON.stringify({schema,rows:[...rows.values()].map(r=>[r.namespace,r.key,r.body,r.tag])});
    if(Buffer.byteLength(data)>fileLimit)throw new Error("Native memo pack exceeds capacity");
    // The memo is disposable: an interrupted write need not survive a
    // power loss. Readers see either the previous complete pack or this one.
    // Authenticate results independently of pack publication.
    try{
      writeFileSync(temporary,data,{flag:"wx",mode:0o600});
      renameSync(temporary,file);
    }finally{try{unlinkSync(temporary);}catch(error){if(!missing(error))throw error;}}
    // Do not label our rows with a path stat: a competing writer may have
    // replaced them already. The next read will load the actual file.
    removeShard(index);
  }
  // Retire interrupted staging files from processes which no longer exist.
  // This touches only this memo's generated temporary names.
  for(const name of readdirSync(directory)){
    const match=/^\.memo-stage-(\d+)-[a-f0-9]{20}$/.exec(name);
    if(!match)continue;
    const pid=Number(match[1]);
    if(!Number.isSafeInteger(pid)||pid<1)continue;
    let dead=false;
    try{process.kill(pid,0);}catch(error){if(error.code==="ESRCH")dead=true;}
    if(dead)try{unlinkSync(path.join(directory,name));}catch(error){if(!missing(error))throw error;}
  }
  return {
    beginRead(){ensure();if(!readPass)resource.begin();readPass=new Set();},
    endRead(){if(readPass){readPass=undefined;resource.end();}},
    refreshGroup(group){for(const index of readPass??[])if((index&7)===group)readPass.delete(index);},
    read(namespace,key,{fresh=false}={}){
      ensure();
      return operation(()=>{
      const index=slot(namespace,key);
      const shard=!fresh&&readPass?.has(index)?shards.get(index):load(index);
      readPass?.add(index);
      const row=shard.rows.get(identity(namespace,key));
      if(shard.invalid)return {status:"invalid"};
      return row?{status:"hit",body:row.body,tag:row.tag}:{status:"miss"};
      });
    },
    write(entries){
      ensure();
      return operation(()=>{
      const changes=new Map();
      for(const row of entries){
        const index=slot(row.namespace,row.key);
        if(!changes.has(index))changes.set(index,[]);
        changes.get(index).push(row);
      }
      for(const [index,updates] of changes){
        // Merge from the latest visible pack, not from an earlier read.
        // Concurrent writers to this same shard may replace each other's
        // memo additions; there is no correctness dependency on retention.
        const previous=load(index),rows=new Map(previous.rows);
        let bytes=previous.bytes,changed=previous.invalid;
        for(const row of updates){
          const id=identity(row.namespace,row.key),old=rows.get(id);
          if(old?.body===row.body&&old.tag===row.tag)continue;
          if(old){bytes-=old.bytes;rows.delete(id);}
          const entry={...row,bytes:Buffer.byteLength(row.body)};
          rows.set(id,entry);bytes+=entry.bytes;changed=true;
        }
        while(rows.size>entryLimit||bytes>byteLimit){
          const [id,row]=rows.entries().next().value;
          rows.delete(id);bytes-=row.bytes;changed=true;
        }
        if(changed)save(index,rows);
      }
      return entries.length;
      });
    },
    stats(){
      ensure();
      return operation(()=>{
      let entries=0,bytes=0;
      for(let i=0;i<count;i++){const shard=load(i);entries+=shard.rows.size;bytes+=shard.bytes;}
      return {entries,bytes};
      });
    },
    close(){closed=true;readPass=undefined;shards.clear();residentBytes=0;resource.close();}
  };
}
