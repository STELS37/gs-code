import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync,writeFileSync,mkdtempSync,rmSync,chownSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import net from "node:net";
import tls from "node:tls";
import {once} from "node:events";
import {createHash,randomBytes} from "node:crypto";
import {readPostgresScramProgram,compileScramEntry} from "../scripts/legacy-archive/build-native-scram.mjs";

// This fixture owns a new disposable PostgreSQL cluster. No credentials,
// data directories, ports or configuration from an existing cluster are read.
// JavaScript supplies socket/TLS transport and independent SQL assertions.
// GS ELF owns SCRAM, negotiation, authentication framing and phase control.
const linux=process.platform==="linux"&&process.arch==="x64";
const configured=process.env.GS_TEST_POSTGRES_BINDIR;
const pgConfig=spawnSync("pg_config",["--bindir"],{encoding:"utf8"});
const bin=configured??(pgConfig.status===0?pgConfig.stdout.trim():"/usr/lib/postgresql/17/bin");
const available=linux&&["postgres","initdb","pg_ctl","psql"].every(f=>existsSync(join(bin,f)))&&spawnSync("openssl",["version"]).status===0;
function checked(command,args,options={}){
  const r=spawnSync(command,args,{encoding:"utf8",timeout:30000,maxBuffer:4*1024*1024,...options});
  assert.equal(r.status,0,`${command}: ${r.error?.message??r.stderr??r.stdout}`);return r.stdout;
}
function pack(data){const b=Buffer.from(data),p=Buffer.alloc(Math.ceil(b.length/4)*4);b.copy(p);return p;}
function frame(regions,scalars){const header=Buffer.alloc(8*(regions.length+scalars.length));
  regions.forEach((b,i)=>header.writeBigUInt64LE(BigInt(b.length/4),8*i));
  scalars.forEach((v,i)=>header.writeBigInt64LE(BigInt(v),8*(regions.length+i)));return Buffer.concat([header,...regions]);
}
function outgoing(type,body){const h=Buffer.alloc(5);h[0]=type.charCodeAt(0);h.writeUInt32BE(body.length+4,1);return Buffer.concat([h,body]);}
function stateMessage(state){const at=state.readUInt32LE(4),n=state.readUInt32LE(8);return state.subarray(at,at+n);}
function protocolReader(socket){
  let pending=Buffer.alloc(0);const iterator=socket[Symbol.asyncIterator]();
  return async()=>{for(;;){
    if(pending.length>=5){const length=pending.readUInt32BE(1);assert.ok(length>=4&&length<1024*1024,"PostgreSQL frame extent");
      if(pending.length>=length+1){const type=String.fromCharCode(pending[0]),body=pending.subarray(5,length+1),raw=pending.subarray(0,length+1);pending=pending.subarray(length+1);return {type,body,raw};}}
    const next=await iterator.next();assert.equal(next.done,false,"PostgreSQL unexpectedly closed connection");pending=Buffer.concat([pending,next.value]);
  }};
}
function serverError(body){const fields={};let at=0;while(at<body.length&&body[at]){
  const key=String.fromCharCode(body[at++]),end=body.indexOf(0,at);assert.ok(end>=at);fields[key]=body.subarray(at,end).toString();at=end+1;
}return fields;}
async function unusedPort(){const server=net.createServer();server.listen(0,"127.0.0.1");await once(server,"listening");const port=server.address().port;
  await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));return port;}

test("GS ELF performs real PostgreSQL SCRAM and TLS channel-bound authentication in a disposable cluster",{skip:!available,timeout:120000},async()=>{
  const directory=mkdtempSync(join(tmpdir(),"gs-scram-pg-")),data=join(directory,"data"),cert=join(directory,"server.crt"),key=join(directory,"server.key"),
    logfile=join(directory,"postgres.log"),root=typeof process.getuid==="function"&&process.getuid()===0,
    identity=root?{uid:Number(checked("id",["-u","postgres"]).trim()),gid:Number(checked("id",["-g","postgres"]).trim())}:{},
    admin="gs_auth_admin",password="pencil",user="gs_auth_client",port=await unusedPort(),program=readPostgresScramProgram(),entries={};
  let running=false;
  try{
    if(root)chownSync(directory,identity.uid,identity.gid);
    checked(join(bin,"initdb"),["-D",data,"--no-locale","-E","UTF8","-U",admin,"--auth-local=trust","--auth-host=scram-sha-256"],identity);
    checked("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-sha256","-days","1","-subj","/CN=localhost",
      "-addext","subjectAltName=DNS:localhost","-keyout",key,"-out",cert]);
    if(root){chownSync(key,identity.uid,identity.gid);chownSync(cert,identity.uid,identity.gid);}
    const sqlPath=p=>p.replaceAll("'","''");
    writeFileSync(join(data,"postgresql.auto.conf"),[
      `listen_addresses = '127.0.0.1'`,`port = ${port}`,`unix_socket_directories = '${sqlPath(directory)}'`,
      "max_connections = 16","shared_buffers = '16MB'","fsync = off","full_page_writes = off","ssl = on",
      `ssl_cert_file = '${sqlPath(cert)}'`,`ssl_key_file = '${sqlPath(key)}'`,"password_encryption = 'scram-sha-256'","scram_iterations = 4096"
    ].join("\n")+"\n");
    writeFileSync(join(data,"pg_hba.conf"),"local all all trust\nhost all all 127.0.0.1/32 scram-sha-256\n");
    if(root){for(const f of ["postgresql.auto.conf","pg_hba.conf"])chownSync(join(data,f),identity.uid,identity.gid);}
    checked(join(bin,"pg_ctl"),["-D",data,"-l",logfile,"-w","-t","15","start"],identity);running=true;
    checked(join(bin,"psql"),["-h",directory,"-p",String(port),"-U",admin,"-d","postgres","-v","ON_ERROR_STOP=1","-c",
      `CREATE ROLE ${user} LOGIN PASSWORD '${password}'; CREATE ROLE gs_auth_prepared LOGIN PASSWORD 'pen\u00adcil'; SET scram_iterations = 5001; CREATE ROLE gs_auth_long LOGIN PASSWORD '${"long".repeat(40)}';`]);
    for(const name of ["pg_scram_step"]){const artifact=compileScramEntry(program,name),file=join(directory,name);
      writeFileSync(file,artifact.image,{mode:0o700});entries[name]=file;}
    const native=(name,regions,scalars)=>{const r=spawnSync(entries[name],[],{input:frame(regions,scalars),env:{PATH:""},timeout:15000,maxBuffer:1024*1024});
      assert.equal(r.status,0,r.error?.message??r.stderr?.toString());assert.equal(r.stdout.length,regions[0].length);return r.stdout;};
    const certificate=readFileSync(cert);
    async function connect({encrypted=false,plus=false,wrongBinding=false,secret=password,role=user,limit=10000,bindingMode=plus?2:0,stripPlus=false}={}){
      let socket=net.connect({host:"127.0.0.1",port});socket.setTimeout(10000,()=>socket.destroy(new Error("fixture connection timeout")));
      try{
        await once(socket,"connect");
        let binding=Buffer.alloc(0);
        if(encrypted){
          const ready=new Promise((resolve,reject)=>{socket.once("error",reject);socket.once("data",chunk=>{socket.pause();resolve(chunk);});});
          const ssl=Buffer.alloc(8);ssl.writeUInt32BE(8);ssl.writeUInt32BE(80877103,4);socket.write(ssl);
          assert.deepEqual(await ready,Buffer.from("S"));
          const secure=tls.connect({socket,servername:"localhost",ca:certificate,rejectUnauthorized:true});socket=secure;
          socket.setTimeout(10000,()=>socket.destroy(new Error("fixture TLS timeout")));await once(socket,"secureConnect");
          assert.equal(socket.authorized,true);assert.equal(socket.isSessionReused(),false);
          if(bindingMode!==0){binding=createHash("sha256").update(socket.getPeerCertificate(true).raw).digest();if(wrongBinding)binding[0]^=1;}
        }
        const receive=protocolReader(socket),params=Buffer.from(`user\0${role}\0database\0postgres\0client_encoding\0UTF8\0application_name\0gs_native_scram_integration\0\0`),startup=Buffer.alloc(8);
        startup.writeUInt32BE(params.length+8);startup.writeUInt32BE(196608,4);socket.write(Buffer.concat([startup,params]));
        const nonce=Buffer.from(randomBytes(24).toString("base64")),ignoredUser=Buffer.from("ignored,=identity"),
          type=Buffer.from(binding.length?"tls-server-end-point":""),secretBytes=Buffer.from(secret);
        let state=Buffer.alloc(2048*4),verified=false,authenticated=false,chosenMechanism,iterations;
        for(;;){
          const m=await receive();
          if(m.type==="R"||m.type==="E"){
            let raw=m.raw;
            if(m.type==="R"){
              const auth=m.body.readUInt32BE(0);
              // Observation only. The native state machine selects the mechanism.
              if(auth===11)iterations=Number(m.body.subarray(4).toString().match(/,i=([0-9]+)/)?.[1]);
              if(auth===10&&stripPlus){
                assert.ok(m.body.subarray(4).includes(Buffer.from("SCRAM-SHA-256-PLUS")));
                const method=Buffer.alloc(4);method.writeUInt32BE(10);
                raw=outgoing("R",Buffer.concat([method,Buffer.from("SCRAM-SHA-256\0\0")]));
              }
            }
            state=native("pg_scram_step",[state,pack(raw),pack(ignoredUser),pack(nonce),pack(type),pack(binding),pack(secretBytes)],
              [raw.length,ignoredUser.length,nonce.length,type.length,binding.length,secretBytes.length,limit,bindingMode]);
            if(m.type==="E"){assert.equal(state.readUInt32LE(),7);return {error:serverError(m.body),verified,authenticated};}
            if(state.readUInt32LE()!==1)return {nativeStatus:state.readUInt32LE(),verified,authenticated,iterations};
            const phase=state.readUInt32LE(12),response=stateMessage(state);
            if(phase===1){assert.equal(response[0],112);chosenMechanism=response.subarray(5,response.indexOf(0,5)).toString();}
            if(phase===3)verified=true;
            if(phase===5){assert.equal(verified,true,"AuthenticationOk preceded server verification");authenticated=true;}
            if(response.length)socket.write(response);
          }else if(m.type==="Z"){assert.equal(authenticated,true);break;}
        }
        socket.write(outgoing("Q",Buffer.from("SELECT current_user, 42::integer;\0")));let row;
        for(;;){const m=await receive();if(m.type==="E")assert.fail(serverError(m.body).M);
          if(m.type==="D"){const count=m.body.readUInt16BE(),values=[];let at=2;for(let i=0;i<count;i++){
            const n=m.body.readInt32BE(at);at+=4;assert.ok(n>=0);values.push(m.body.subarray(at,at+n).toString());at+=n;}assert.equal(at,m.body.length);row=values;}
          if(m.type==="Z")break;
        }
        socket.write(outgoing("X",Buffer.alloc(0)));assert.deepEqual(row,[role,"42"]);
        return {verified,authenticated,chosenMechanism,iterations,row};
      }finally{socket.destroy();}
    }
    for(const options of [{},{encrypted:true},{encrypted:true,plus:true},{encrypted:true,bindingMode:1},{bindingMode:1},{role:"gs_auth_prepared"},
      {encrypted:true,plus:true,role:"gs_auth_long",secret:"long".repeat(40)}]){
      const r=await connect(options);assert.equal(r.authenticated,true,JSON.stringify(r));assert.equal(r.verified,true);
      assert.equal(r.iterations,options.role==="gs_auth_long"?5001:4096);
      assert.equal(r.chosenMechanism,options.plus||(options.encrypted&&options.bindingMode===1)?"SCRAM-SHA-256-PLUS":"SCRAM-SHA-256");
    }
    for(const options of [{secret:"wrong password"},{encrypted:true,plus:true,wrongBinding:true}]){
      const r=await connect(options);assert.equal(r.authenticated,false);assert.equal(r.verified,false);assert.equal(r.error?.C,options.wrongBinding?"28000":"28P01",JSON.stringify(r));
    }
    const unavailable=await connect({bindingMode:2});assert.equal(unavailable.nativeStatus,9);assert.equal(unavailable.authenticated,false);
    const budget=await connect({limit:4095});assert.equal(budget.nativeStatus,6);assert.equal(budget.authenticated,false);
    const downgrade=await connect({encrypted:true,bindingMode:1,stripPlus:true});assert.equal(downgrade.authenticated,false);assert.ok(downgrade.error,JSON.stringify(downgrade));
    const parallel=await Promise.all(Array.from({length:4},(_,i)=>connect({encrypted:i%2===1,plus:i%2===1})));
    assert.ok(parallel.every(r=>r.authenticated&&r.verified));
    console.log("live PostgreSQL SCRAM observations",{successfulSessions:11,rejectedSessions:5,TLSCertificateVerified:true,channelBinding:true,nativeNegotiationAndFraming:true,
      server:checked(join(bin,"postgres"),["--version"]).trim()});
  }finally{
    if(running){const r=spawnSync(join(bin,"pg_ctl"),["-D",data,"-m","immediate","-w","-t","15","stop"],{...identity,encoding:"utf8",timeout:20000});
      if(r.status!==0)throw new Error("Disposable SCRAM PostgreSQL cleanup failed: "+(r.stderr??r.error?.message));}
    rmSync(directory,{recursive:true,force:true});
  }
});
