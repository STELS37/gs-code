// Shared lightweight Linux execution transport. Semantic compilation
// and verification live at the caller; this module imports only host IO.
import {spawn} from "node:child_process";
import {createHash} from "node:crypto";
import {mkdtempSync,writeFileSync,readFileSync,openSync,closeSync,unlinkSync,rmSync,fstatSync,constants} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const fail=reason=>{throw new Error("GS deployment: "+reason);};
export function withNativeImageDescriptor(image,invoke){
  if(process.platform!=="linux"||process.arch!=="x64")fail("native deployment launcher requires Linux x86-64");
  const dir=mkdtempSync(join(tmpdir(),"gs-deployment-run-")),file=join(dir,"image");
  let fd;
  try{
    writeFileSync(file,image,{flag:"wx",mode:0o700});
    fd=openSync(file,"r");unlinkSync(file);
    return invoke(fd);
  }finally{if(fd!==undefined)closeSync(fd);rmSync(dir,{recursive:true,force:true});}
}

// Bootstrap images have an exact build-time identity. Open that inode,
// check the actual bytes, and execute the same descriptor. Unlike
// arbitrary deployment images, this does not create a private ELF copy.
export function withCheckedNativeImageFile(file,expected,bytes,invoke){
  if(process.platform!=="linux"||process.arch!=="x64")fail("native deployment launcher requires Linux x86-64");
  const fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW);
  try{
    const before=fstatSync(fd,{bigint:true});
    if(!before.isFile()||before.size!==BigInt(bytes))fail("bootstrap image extent mismatch");
    const hash=createHash("sha256").update(readFileSync(fd)).digest("hex"),after=fstatSync(fd,{bigint:true});
    if(hash!==expected||after.dev!==before.dev||after.ino!==before.ino||after.size!==before.size||
      after.mtimeNs!==before.mtimeNs||after.ctimeNs!==before.ctimeNs)fail("bootstrap image identity mismatch");
    return invoke(fd);
  }finally{closeSync(fd);}
}
// Generic resident transport for a freshly verified record image. The
// machine protocol is the authority for computation and rejection; the
// host only prevents malformed byte frames from desynchronizing a pipe.
const residentWidths=Object.freeze({"u8-le":1,"u16-le":2,"s32-le":4,"u32-le":4,"safe64-le":8});
function residentRequestExtent(manifest,data){
  const {regions,scalars,recordExtent,zeroInitializedRegion,resident,fileRegion}=manifest.input,
    header=8*(regions.length+scalars.length);
  if(data.length<header)fail("truncated resident request header");
  let total=0n,wire=BigInt(header),first=0n;
  for(let i=0;i<regions.length;i++){
    const count=data.readBigUInt64LE(8*i),width=residentWidths[regions[i].encoding];
    if(!width||count>0xffffffffn||recordExtent!==undefined&&count!==BigInt(recordExtent))
      fail("invalid resident region extent");
    const bytes=count*BigInt(width);
    if(fileRegion&&i===regions.length-1){
      if(count!==BigInt(fileRegion.records)||bytes!==BigInt(fileRegion.bytes))fail("invalid resident file region extent");
      continue;
    }
    total+=bytes;
    if(!i)first=bytes;
    if(i!==0||zeroInitializedRegion===undefined)wire+=bytes;
  }
  if(total>BigInt(resident.capacityBytes)||wire!==BigInt(data.length))fail("resident request capacity or framing");
  for(let i=0;i<scalars.length;i++)if(scalars[i].type==="bool"&&data.readBigUInt64LE(8*(regions.length+i))>1n)
    fail("invalid resident Boolean header");
  return manifest.output.type==="bytes"?{maximum:Number(manifest.output.length==="checked-first-region-byte-span"?first:first/4n)}:
    {exact:manifest.output.type==="ints"?Number(first):8};
}
export function openCheckedResident({image,manifest,release,generation,imageFile},{timeout,env={},fileDescriptor,fileGeometry}={}){
  if(manifest.schema!=="gs-code/native-linux-regions-v1"||!manifest.responseFrame||!manifest.input.resident)
    fail("expected a verified resident record image");
  if(timeout!==undefined&&(!Number.isInteger(timeout)||timeout<1||timeout>0x7fffffff))fail("invalid resident request timeout");
  // The dynamic image accepts geometry only as a startup descriptor.
  // Specialize the checked wire shape, never the executable bytes.
  let region=manifest.input.fileRegion,boot;
  if(region?.dynamic){
    const {offset,records}=fileGeometry??{},bytes=records*region.width,
      arena=region.ownedPages+offset%4096+bytes;
    if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(records)||records<1||
      !Number.isSafeInteger(bytes)||!Number.isSafeInteger(offset+bytes)||arena>region.maximumArenaBytes)
      fail("invalid resident borrowed file geometry");
    region={...region,offset,records,bytes};
    manifest={...manifest,input:{...manifest.input,fileRegion:region}};
    boot=Buffer.alloc(16);boot.writeBigUInt64LE(BigInt(offset));boot.writeBigUInt64LE(BigInt(records),8);
  }else if(fileGeometry!==undefined)fail("unexpected resident file geometry");
  if(region?(!Number.isInteger(fileDescriptor)||fileDescriptor<0):fileDescriptor!==undefined)
    fail("resident file descriptor does not match the verified entry");
  let file,identity,child;
  function stableFile(){
    if(!region)return;
    if(file===undefined)fail("resident borrowed file lease closed");
    const now=fstatSync(file,{bigint:true});
    // The immutable owner may unlink the generation while readers
    // retain its descriptor; the inode and its bytes remain addressable.
    if(now.dev!==identity.dev||now.ino!==identity.ino||now.size!==identity.size||
      now.mtimeNs!==identity.mtimeNs||now.ctimeNs!==identity.ctimeNs&&now.nlink===identity.nlink)
      fail("resident borrowed file changed");
    identity=now;
  }
  try{
    if(region){
      // Reopen the supplied descriptor, never its pathname. The caller
      // remains the owner of the original; the resident owns this lease.
      const supplied=fstatSync(fileDescriptor,{bigint:true});
      if(!supplied.isFile())fail("resident borrowed descriptor is not a regular file");
      file=openSync("/proc/self/fd/"+fileDescriptor,constants.O_RDONLY);
      identity=fstatSync(file,{bigint:true});
      if(identity.dev!==supplied.dev||identity.ino!==supplied.ino)fail("resident borrowed descriptor identity changed");
      if(!identity.isFile()||identity.size<BigInt(region.offset)+BigInt(region.bytes))
        fail("resident borrowed file extent");
    }
    const launch=fd=>region?
      spawn("/proc/self/fd/4",[],{stdio:["pipe","pipe","ignore",file,fd],env}):
      spawn("/proc/self/fd/3",[],{stdio:["pipe","pipe","ignore",fd],env});
    child=imageFile===undefined?withNativeImageDescriptor(image,launch):
      withCheckedNativeImageFile(imageFile,manifest.imageHash,manifest.bytes,launch);
  }catch(error){if(file!==undefined)closeSync(file);throw error;}
  const stream=child.stdout[Symbol.asyncIterator]();
  let pending=Buffer.alloc(0),tail=Promise.resolve(),closing,accepting=true,broken,exited;
  const done=new Promise(resolve=>{
    child.once("error",error=>{broken??=error;});
    child.once("close",(status,signal)=>{
      if(file!==undefined){closeSync(file);file=undefined;}
      exited={status,signal};resolve(exited);
    });
  });
  child.stdin.on("error",error=>{broken??=error;});
  if(boot){
    // Queue startup before the first request and close. A failed startup
    // is terminal, exactly like a malformed response frame.
    const startup=new Promise((resolve,reject)=>child.stdin.write(boot,error=>error?reject(error):resolve()));
    tail=startup.then(()=>boot.fill(0),error=>{boot.fill(0);stop(error);});
  }
  function stop(error){
    broken??=error;accepting=false;pending.fill(0);pending=Buffer.alloc(0);
    if(!exited)child.kill("SIGKILL");
    child.stdin.destroy();child.stdout.destroy();
  }
  async function exactBytes(length){
    const out=Buffer.alloc(length);let at=0;
    try{
      while(at<length){
        if(!pending.length){
          const item=await stream.next();
          if(item.done)fail("resident response truncated");
          pending=Buffer.from(item.value.buffer,item.value.byteOffset,item.value.byteLength);
        }
        const n=Math.min(pending.length,length-at);pending.copy(out,at,0,n);
        pending.fill(0,0,n);pending=pending.subarray(n);at+=n;
      }
      return out;
    }catch(error){out.fill(0);throw error;}
  }
  async function exchange(data,extent){
    let timer;
    try{
      if(broken)throw broken;
      if(exited)fail("resident execution has exited");
      stableFile();
      if(timeout!==undefined)timer=setTimeout(()=>stop(new Error("GS deployment: resident request timed out")),timeout);
      try{await new Promise((resolve,reject)=>child.stdin.write(data,error=>error?reject(error):resolve()));}
      finally{data.fill(0);}
      const header=await exactBytes(16),status=header.readBigUInt64LE(0),length=header.readBigUInt64LE(8);
      if(status===3n&&length===0n){stableFile();return {status:3,stdout:Buffer.alloc(0)};}
      if(status!==0n||extent.exact!==undefined&&length!==BigInt(extent.exact)||
        extent.maximum!==undefined&&length>BigInt(extent.maximum))fail("invalid resident response frame");
      const stdout=await exactBytes(Number(length));
      try{stableFile();return {status:0,stdout};}
      catch(error){stdout.fill(0);throw error;}
    }catch(error){stop(error);throw broken??error;}
    finally{data.fill(0);if(timer!==undefined)clearTimeout(timer);}
  }
  function run(input){
    if(!accepting)return Promise.reject(broken??new Error("GS deployment: resident execution is closing"));
    if(!(input instanceof Uint8Array))return Promise.reject(new TypeError("GS deployment: expected resident input bytes"));
    const data=Buffer.from(input);let extent;
    try{extent=residentRequestExtent(manifest,data);}
    catch(error){data.fill(0);return Promise.reject(error);}
    const request=tail.then(()=>exchange(data,extent));
    tail=request.then(()=>{},()=>{});
    return request.then(result=>({release:release&&structuredClone(release),generation,imageHash:manifest.imageHash,...result}));
  }
  function close(){
    if(closing)return closing;
    accepting=false;
    closing=tail.then(async()=>{
      if(!broken){
        child.stdin.end();
        // Successful shutdown is exactly EOF after all completed frames.
        try{if(pending.length||!(await stream.next()).done)fail("unexpected resident trailing response");}
        catch(error){stop(error);}
      }
      const result=await done;
      if(broken)throw broken;
      if(result.status!==0||result.signal!==null)fail("resident execution exited without clean EOF");
      return result;
    });
    return closing;
  }
  function abort(){
    stop(new Error("GS deployment: resident execution aborted"));
    return done;
  }
  return Object.freeze({pid:child.pid,manifest:structuredClone(manifest),run,close,abort,
    assertStable(){
      if(!accepting||exited)throw broken??new Error("GS deployment: resident execution is closed");
      try{stableFile();}catch(error){stop(error);throw error;}
    },
    ...(release===undefined?{}:{release:structuredClone(release),generation})});
}
