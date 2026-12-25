import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readdirSync,readFileSync,writeFileSync,renameSync,symlinkSync,unlinkSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {createHash} from "node:crypto";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {openNativeBinaryStore,resolveNativeByteRange,NativeByteRangeError,acquireNativeBinaryRead} from "../src/native-binary-store.mjs";
import {openNativeRelationsStore} from "../src/native-relations-store.mjs";
import {createGreenChatMedia} from "../integration/greenchat/media.mjs";

const setup=t=>{const dir=mkdtempSync(path.join(tmpdir(),"gs-binary-"));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;};
const digest=b=>createHash("sha256").update(b).digest("hex");
const location=(dir,hash)=>path.join(dir,hash.slice(0,2),hash.slice(2));
const stored=dir=>readdirSync(dir,{withFileTypes:true}).filter(e=>e.name!==".profile").flatMap(e=>e.isDirectory()?readdirSync(path.join(dir,e.name)).map(n=>e.name+n):[e.name]).sort();
async function* chunks(bytes,width=32768){for(let i=0;i<bytes.length;i+=width)yield bytes.subarray(i,i+width);}
async function bytesOf(stream){const parts=[];for await(const part of stream)parts.push(part);return Buffer.concat(parts);}
const req=(operation,args)=>({operation,arguments:args,limit:0});
const model=readFileSync(new URL("../integration/greenchat/unread.gs",import.meta.url),"utf8");
const member=user_id=>({chat_id:1,user_id,last_read:0,read_present:false,read_updated_at:0,state:"active",marked_unread:false,
  archived:false,muted_until:0,history_min:0,cleared_up_to:0,anonymous:false});
const initial={chats:[{id:1,deleted:false,kind:"group",last_message_id:0,updated_at:0,sensitive:false}],
  members:[1,2,3].map(member),posting_access:[1,2,3].map(user_id=>({chat_id:1,user_id,send:true,publish:true,edit:true,channel_post:false,delete_others:false,media:true})),
  sequence_heads:[{kind:"message",last:0}]};
function sendOnce(store,file_id,client_id){
  return store.apply(req("send_message",{chat_id:1,user_id:1,client_id,kind:"photo",text:"once",file_id,view_once:true,spoiler:false,ttl_sec:0,
    reply_to:0,parent_id:0,scheduled_at:0,silent:false,mention_ids:[],now:100,clear_draft:false,draft_generation:"",draft_version:0,draft_normalized:""})).result.message_id;
}
function grant(store,file_id,users){
  return store.apply({expectedRevision:store.describe().revision,changes:users.map(user_id=>({relation:"file_download_access",op:"upsert",row:{file_id,user_id}})),limit:0});
}

test("streaming binary publication deduplicates exact bytes and preserves stable descriptors",async t=>{
  const dir=setup(t),objects=openNativeBinaryStore(dir),data=Buffer.alloc(2*1024*1024);
  for(let i=0;i<data.length;i++)data[i]=i%251;
  const hash=digest(data);
  const [a,b]=await Promise.all([objects.put(chunks(data),{expectedHash:hash,expectedSize:data.length}),objects.put(chunks(data,19001))]);
  assert.equal(a.hash,hash);assert.equal(b.hash,hash);assert.equal(Number(a.created)+Number(b.created),1);
  assert.deepEqual(stored(dir),[hash]);assert.deepEqual(objects.audit(hash,data.length),{hash,size:data.length});
  const range=resolveNativeByteRange(data.length,"bytes=12345-67890");
  assert.deepEqual(await bytesOf(objects.acquireRead(hash,data.length).stream(range)),data.subarray(12345,67891));
  assert.deepEqual(await bytesOf(objects.acquireRead(hash,data.length).stream(resolveNativeByteRange(data.length,"bytes=-513"))),data.subarray(-513));
  assert.deepEqual(resolveNativeByteRange(10,"bytes=5-99999999999999999999999999999"),{start:5,length:5,partial:true});
  assert.throws(()=>resolveNativeByteRange(10,"bytes=99999999999999999999999999999-"),NativeByteRangeError);
  assert.throws(()=>resolveNativeByteRange(10,"bytes=-0"),NativeByteRangeError);
  assert.deepEqual(resolveNativeByteRange(10,"bytes=0-1,4-5"),{start:0,length:10,partial:false});
  const empty=await objects.put(Buffer.alloc(0));assert.equal(empty.size,0);
  assert.equal((await bytesOf(objects.acquireRead(empty.hash,0).stream())).length,0);
  await assert.rejects(objects.put(chunks(data),{maxBytes:100}),/capacity/);
  await assert.rejects(objects.put(Buffer.from("different"),{expectedHash:hash}),/checksum mismatch/);
  await assert.rejects(objects.put(Buffer.from("different"),{expectedSize:100}),/size mismatch/);
  await assert.rejects(objects.put((async function*(){yield Buffer.from("partial");throw Error("source disconnected");})()),/source disconnected/);
  assert.deepEqual(stored(dir),[hash,empty.hash].sort());
  const file=location(dir,hash),original=file+".original";
  const descriptor=objects.acquireRead(hash,data.length);renameSync(file,original);writeFileSync(file,Buffer.alloc(data.length,7));
  assert.deepEqual(await bytesOf(descriptor.stream(range)),data.subarray(12345,67891));
  assert.throws(()=>objects.audit(hash,data.length),/checksum mismatch/);
  await assert.rejects(objects.put(chunks(data)),/checksum mismatch/);
  unlinkSync(file);symlinkSync(original,file);
  assert.throws(()=>objects.acquireRead(hash,data.length));
  unlinkSync(file);renameSync(original,file);
  assert.deepEqual(objects.audit(hash),{hash,size:data.length});
  assert.deepEqual(stored(dir),[hash,empty.hash].sort());
});

test("actual HTTP upload and ranged delivery share logical file facts and one-time claims",async t=>{
  const dir=setup(t),state=path.join(dir,"state"),blobs=path.join(dir,"objects"),store=openNativeRelationsStore(state,model,{initial,resources:false});
  const key=Buffer.alloc(32,19);
  const media=createGreenChatMedia({store,directory:blobs,key,cryptoBackend:"gs"}),objects=openNativeBinaryStore(blobs,{key,cryptoBackend:"gs"});
  const data=Buffer.alloc(256*1024);for(let i=0;i<data.length;i++)data[i]=i%239;
  const users=new Map([["owner",1],["peer",2],["other",3],["foreign",4]]);
  // This loopback harness provides a host-owned principal resolver. The
  // native media adapter receives the authenticated account, not a raw
  // caller-supplied user ID or digest.
  const server=createServer(async(req,res)=>{
    const user=users.get(req.headers.authorization?.replace(/^Bearer /,""));
    if(!user){res.writeHead(401);return res.end();}
    try{
      if(req.method==="POST"&&req.url==="/upload"){
        const result=await media.register(req,{ownerId:user,name:"document.bin",mime:"application/octet-stream"},{maxBytes:2*1024*1024});
        res.writeHead(201,{"Content-Type":"application/json"});return res.end(JSON.stringify(result));
      }
      const match=/^\/files\/([1-9][0-9]*)$/.exec(req.url??"");
      if(req.method==="GET"&&match)return await media.deliver(res,{fileId:match[1],userId:user,now:100,range:req.headers.range});
      res.writeHead(404);res.end();
    }catch(error){
      if(res.headersSent){res.destroy();return;}
      if(error instanceof NativeByteRangeError){res.writeHead(416,{"Content-Range":"bytes */"+error.size});return res.end();}
      const status=/viewed once/.test(error.message)?410:/file not found|ENOENT/.test(error.message)?404:400;
      res.writeHead(status);res.end();
    }
  });
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  t.after(()=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);}));
  const url="http://127.0.0.1:"+server.address().port;
  const upload=async token=>{
    const response=await fetch(url+"/upload",{method:"POST",headers:{Authorization:"Bearer "+token},body:chunks(data),duplex:"half"});
    assert.equal(response.status,201);return response.json();
  };
  const [one,two]=await Promise.all([upload("owner"),upload("peer")]);
  assert.notEqual(one.file_id,two.file_id);assert.equal(one.size,data.length);assert.equal(two.size,data.length);
  assert.deepEqual(stored(blobs),[digest(data)]);assert.equal(store.query({relation:"files",limit:0}).total,2);
  const ref=store.query({relation:"file_objects",key:{file_id:one.file_id}}).row;
  assert.equal(ref.hash,digest(data));assert.equal(ref.size,String(data.length));
  assert.equal(store.query({relation:"file_objects",key:{file_id:two.file_id}}).row.hash,ref.hash);
  const get=(id,token,range)=>fetch(url+"/files/"+id,{headers:{Authorization:"Bearer "+token,...(range===undefined?{}:{Range:range})}});
  let response=await get(one.file_id,"owner","bytes=17-159");
  assert.equal(response.status,206);assert.equal(response.headers.get("content-range"),"bytes 17-159/"+data.length);
  assert.equal(response.headers.get("cache-control"),"private, no-store");
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),data.subarray(17,160));
  response=await get(one.file_id,"peer");assert.equal(response.status,404);
  // A different logical owner with the same blob does not gain access to
  // the first owner's reference. Deduplication is not authorization.
  response=await get(two.file_id,"peer");assert.equal(response.status,200);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),data);
  const once=await media.register(chunks(data),{ownerId:1,name:"photo.jpg",mime:"image/jpeg",photoClean:true});
  const messageId=sendOnce(store,once.file_id,"once");grant(store,once.file_id,[2,3]);
  response=await get(once.file_id,"peer","bytes=9999999-");assert.equal(response.status,416);
  assert.equal(store.query({relation:"view_once_reads",limit:0}).total,0);
  // Failure to open the verified object must not burn a recipient's claim.
  const file=location(blobs,ref.hash);renameSync(file,file+".offline");
  response=await get(once.file_id,"peer");assert.equal(response.status,404);
  assert.equal(store.query({relation:"view_once_reads",limit:0}).total,0);
  renameSync(file+".offline",file);
  const cipher=readFileSync(file),corrupt=Buffer.from(cipher);corrupt[130]^=1;writeFileSync(file,corrupt);
  response=await get(once.file_id,"peer");assert.equal(response.status,400);
  assert.equal(store.query({relation:"view_once_reads",limit:0}).total,0);
  writeFileSync(file,cipher);
  const race=await Promise.all([get(once.file_id,"peer"),get(once.file_id,"peer"),get(once.file_id,"other")]);
  assert.equal(race.filter(r=>r.status===200).length,2);assert.equal(race.filter(r=>r.status===410).length,1);
  for(const r of race)if(r.status===200)assert.deepEqual(Buffer.from(await r.arrayBuffer()),data);
  assert.equal(store.query({relation:"view_once_reads",limit:0}).total,2);
  assert.equal(store.query({relation:"view_once_reads",key:{message_id:messageId,user_id:2}}).row.viewed_at,"100");
  response=await get(once.file_id,"owner");assert.equal(response.status,200);await response.arrayBuffer();
  // Deterministically revoke access between descriptor planning and
  // strict publication, using an independent durable-store instance.
  const revoked=await media.register(chunks(data),{ownerId:1,name:"another.jpg",mime:"image/jpeg",photoClean:true});
  const revokedMessage=sendOnce(store,revoked.file_id,"revoked");grant(store,revoked.file_id,[2]);
  const other=openNativeRelationsStore(state,model,{resources:false});let injected=false;
  assert.throws(()=>acquireNativeBinaryRead({store,objects,request:req("authorize_file_read",{file_id:revoked.file_id,user_id:2,for_url:false,now:100}),
    resolve(result,query){
      const reference=query({relation:"file_objects",key:{file_id:result.file_id}}).row;
      if(!injected){injected=true;other.apply({expectedRevision:other.describe().revision,changes:[{relation:"file_download_access",op:"delete",key:{file_id:revoked.file_id,user_id:2}}],limit:0});}
      return reference;
    }}),/file not found/);
  assert.equal(store.query({relation:"view_once_reads",key:{message_id:revokedMessage,user_id:2}}).row,null);
  assert.deepEqual(stored(blobs),[digest(data)]);
  store.checkpoint();
  const reopened=openNativeRelationsStore(state,model,{resources:false}),after=createGreenChatMedia({store:reopened,directory:blobs,key,cryptoBackend:"gs"});
  assert.deepEqual(after.audit(one.file_id),{hash:digest(data),size:data.length});
  assert.throws(()=>after.acquire({fileId:once.file_id,userId:2,now:101}),/viewed once/);
  assert.deepEqual(await bytesOf(after.acquire({fileId:one.file_id,userId:1,now:101}).descriptor.stream()),data);
});

test("independent processes share one binary object and commit one claim per recipient",async t=>{
  const dir=setup(t),state=path.join(dir,"state"),blobs=path.join(dir,"objects");
  const store=openNativeRelationsStore(state,model,{initial,resources:false});
  const key=Buffer.alloc(32,53),media=createGreenChatMedia({store,directory:blobs,key,cryptoBackend:"gs"});
  const workerSource=`
    import {openNativeRelationsStore} from "./src/native-relations-store.mjs";
    import {createGreenChatMedia} from "./integration/greenchat/media.mjs";
    import {readFileSync} from "node:fs";
    const [state,blobs,raw]=process.argv.slice(1),args=JSON.parse(raw);
    const store=openNativeRelationsStore(state,readFileSync("integration/greenchat/unread.gs","utf8"),{resources:false});
    const media=createGreenChatMedia({store,directory:blobs,key:Buffer.alloc(32,53),cryptoBackend:"gs"});
    console.log("ready");
    process.stdin.once("data",async()=>{
      try{
        let result;
        if(args.kind==="upload")result=await media.register(Buffer.alloc(65536,13),{ownerId:args.userId,name:"same.jpg",mime:"image/jpeg",photoClean:true});
        else {
          const acquired=media.acquire({fileId:args.fileId,userId:args.userId,now:100});let bytes=0;
          for await(const chunk of acquired.descriptor.stream(acquired.interval))bytes+=chunk.length;
          result={bytes};
        }
        console.log(JSON.stringify({ok:true,result}));
      }catch(error){console.log(JSON.stringify({ok:false,error:error.message}));}
      process.stdin.pause();
    });`;
  async function wave(args){
    const workers=args.map(a=>{
      const child=spawn(process.execPath,["--input-type=module","-e",workerSource,state,blobs,JSON.stringify(a)],{cwd:path.resolve(new URL("..",import.meta.url).pathname),stdio:["pipe","pipe","pipe"]});
      t.after(()=>{if(child.exitCode===null)child.kill();});
      let output="",error="";
      const ready=new Promise((resolve,reject)=>{child.on("error",reject);child.stdout.on("data",b=>{output+=b.toString();if(output.includes("ready\n"))resolve();});child.on("exit",code=>{if(!output.includes("ready\n"))reject(Error("worker "+code+" "+error));});});
      child.stderr.on("data",b=>error+=b.toString());
      const done=new Promise((resolve,reject)=>child.on("exit",code=>code===0?resolve(JSON.parse(output.trim().split("\n").at(-1))):reject(Error(error))));
      return {ready,done,start:()=>child.stdin.end("go")};
    });
    await Promise.all(workers.map(w=>w.ready));workers.forEach(w=>w.start());return Promise.all(workers.map(w=>w.done));
  }
  const uploads=await wave([1,2,3,1].map(userId=>({kind:"upload",userId})));
  assert.ok(uploads.every(r=>r.ok));assert.equal(new Set(uploads.map(r=>r.result.file_id)).size,4);
  assert.deepEqual(stored(blobs),[digest(Buffer.alloc(65536,13))]);assert.equal(store.query({relation:"file_objects",limit:0}).total,4);
  const fileId=uploads[0].result.file_id,id=sendOnce(store,fileId,"multiprocess-once");grant(store,fileId,[2,3]);
  const reads=await wave([2,2,3,3].map(userId=>({kind:"read",fileId,userId})));
  assert.equal(reads.filter(r=>r.ok).length,2);assert.ok(reads.filter(r=>!r.ok).every(r=>/viewed once/.test(r.error)));
  assert.ok(reads.filter(r=>r.ok).every(r=>r.result.bytes===65536));
  assert.equal(store.query({relation:"view_once_reads",limit:0}).total,2);
  for(const u of [2,3])assert.equal(store.query({relation:"view_once_reads",key:{message_id:id,user_id:u}}).row.viewed_at,"100");
  assert.equal(media.audit(fileId).size,65536);
});


test("authenticated object blocks support partial reads and reject tampering",async t=>{
  const dir=setup(t),key=Buffer.alloc(32,41),objects=openNativeBinaryStore(dir,{key}),data=Buffer.alloc(3*65536+73);
  for(let i=0;i<data.length;i++)data[i]=(i*37)%251;
  const a=await objects.put(chunks(data,17001)),file=location(dir,a.hash),encoded=readFileSync(file);
  assert.equal(encoded.length,data.length+120+4*16);
  assert.ok(!encoded.includes(data.subarray(0,256)));
  const b=await objects.put(chunks(data,65537));assert.equal(b.created,false);assert.equal(b.hash,a.hash);
  assert.deepEqual(stored(dir),[a.hash]);assert.deepEqual(objects.audit(a.hash),{hash:a.hash,size:data.length});
  assert.throws(()=>openNativeBinaryStore(dir),/profile or key mismatch/);
  assert.throws(()=>openNativeBinaryStore(dir,{key:Buffer.alloc(32,42)}),/profile or key mismatch/);
  for(const range of ["bytes=65530-65545","bytes=131070-196610","bytes=-73","bytes=5-"]){
    const interval=resolveNativeByteRange(data.length,range),opened=objects.acquireRead(a.hash,data.length);
    opened.prepare(interval);assert.deepEqual(await bytesOf(opened.stream(interval)),data.subarray(interval.start,interval.start+interval.length));
  }
  const empty=await objects.put(Buffer.alloc(0));assert.equal(readFileSync(location(dir,empty.hash)).length,120);
  assert.deepEqual(objects.audit(empty.hash,0),{hash:empty.hash,size:0});
  // The authenticated header binds the digest, key and exact plaintext
  // length, while per-block tags prevent swapping or editing records.
  const header=Buffer.from(encoded);header[16]^=1;writeFileSync(file,header);
  assert.throws(()=>objects.acquireRead(a.hash,data.length),/header authentication failed/);
  const swapped=Buffer.from(encoded),stride=65536+16;
  encoded.subarray(120+stride,120+2*stride).copy(swapped,120);
  writeFileSync(file,swapped);
  const rejected=objects.acquireRead(a.hash,data.length);
  assert.throws(()=>rejected.prepare({start:0,length:1}),/block authentication failed/);rejected.close();
  const later=Buffer.from(encoded);later[120+stride+27]^=1;writeFileSync(file,later);
  assert.deepEqual(await bytesOf(objects.acquireRead(a.hash,data.length).stream({start:0,length:30})),data.subarray(0,30));
  await assert.rejects(bytesOf(objects.acquireRead(a.hash,data.length).stream({start:65536,length:100})),/block authentication failed/);
  assert.throws(()=>objects.audit(a.hash),/block authentication failed/);
  await assert.rejects(objects.put(chunks(data)),/block authentication failed/);
  writeFileSync(file,encoded);
  assert.deepEqual(await bytesOf(objects.acquireRead(a.hash,data.length).stream()),data);
  assert.deepEqual(objects.audit(a.hash),{hash:a.hash,size:data.length});
});
