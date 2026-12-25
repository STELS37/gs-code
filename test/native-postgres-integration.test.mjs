// The Unix socket and process lifecycle are independent test fixtures.
// Every PostgreSQL request, packet boundary and decoded field is produced
// by the compiled GS executables, not by a JavaScript PostgreSQL driver.
import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,mkdtempSync,mkdirSync,chownSync,readFileSync,writeFileSync,appendFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import {createConnection} from "node:net";
import {once} from "node:events";
import {buildNativePostgres} from "../scripts/legacy-archive/build-native-postgres.mjs";

const linux=process.platform==="linux"&&process.arch==="x64";
const detected=spawnSync("pg_config",["--bindir"],{encoding:"utf8"});
const bindir=process.env.PG_BINDIR??(detected.status===0?detected.stdout.trim():"");
const available=linux&&["initdb","pg_ctl","postgres"].every(name=>existsSync(join(bindir,name)));
const empty=Buffer.alloc(0),strings=(...s)=>Buffer.concat(s.map(v=>Buffer.concat([Buffer.from(v),Buffer.from([0])])));
function pad(b){const out=Buffer.alloc(Math.ceil(b.length/4)*4);Buffer.from(b).copy(out);return out;}
function words32(values){const b=Buffer.alloc(4*values.length);values.forEach((v,i)=>b.writeUInt32LE(v,4*i));return b;}
function words64(values){const b=Buffer.alloc(8*values.length);values.forEach((v,i)=>b.writeBigUInt64LE(BigInt(v),8*i));return b;}
function parseState(state,packet){
  const h=Array.from({length:32},(_,i)=>state.readUInt32LE(4*i)),fields=[];
  assert.equal(h[0],1,`GS rejected server message ${packet.toString("hex")}: ${h[0]}`);
  for(let i=0;i<h[11];i++){
    const at=128+40*i,d=Array.from({length:10},(_,j)=>state.readUInt32LE(at+4*j));
    fields.push({kind:d[0],null:d[3]===1,tag:d[3],oid:d[6],format:d[9],value:packet.subarray(d[1],d[1]+d[2])});
  }
  return {tag:String.fromCharCode(h[4]),detail:h[7],fields,payload:packet.subarray(h[8],h[8]+h[9]),raw:packet};
}
class NativePostgresFixture{
  constructor(directory){this.directory=directory;this.capacity=32+16384;this.state=Buffer.alloc(4*this.capacity);this.calls=0;this.received=0;this.pending=null;this.inbox=[];this.failure=null;}
  run(target,header,payload){
    this.calls++;const r=spawnSync(join(this.directory,`postgres-${target}.elf`),[],{
      input:Buffer.concat([words64(header),...payload]),env:{PATH:""},timeout:10000,maxBuffer:4*1024*1024});
    assert.equal(r.status,0,`${target}: ${r.error??r.signal??r.stderr?.toString()}`);return r.stdout;
  }
  encode(operation,input=empty,meta=[],arg=0){
    const data=pad(input),parameters=words32(meta),capacity=32+Math.ceil((input.length+meta.length*4+128)/4);
    return this.run("encode",[capacity,data.length/4,meta.length,input.length,operation,arg],[data,parameters]);
  }
  decode(packet){const data=pad(packet);return parseState(this.run("decode",[32+10*packet.length,data.length/4,packet.length,0],[data]),packet);}
  feed(chunk){
    try{
      let at=0;
      while(at<chunk.length){
        const rest=chunk.subarray(at),data=pad(rest);
        this.state=this.run("receive",[this.capacity,data.length/4,rest.length],[this.state,data]);
        const status=this.state.readUInt32LE(0),consumed=this.state.readUInt32LE(12);
        assert.ok(consumed>0&&consumed<=rest.length,`invalid receive progress ${status}/${consumed}`);at+=consumed;
        assert.ok(status===0||status===1,`GS receiver rejected server frame: ${status}`);
        if(status===1){
          const packet=Buffer.from(this.state.subarray(128,128+this.state.readUInt32LE(8))),message=this.decode(packet);
          this.received++;this.state=Buffer.alloc(4*this.capacity);
          if(this.pending){
            this.pending.messages.push(message);
            if(this.pending.until(this.pending.messages)){
              const p=this.pending;this.pending=null;clearTimeout(p.timer);p.resolve(p.messages);
            }
          }else this.inbox.push(message);
        }
      }
    }catch(error){this.fail(error);}
  }
  fail(error){this.failure=error;if(this.pending){const p=this.pending;this.pending=null;clearTimeout(p.timer);p.reject(error);}this.socket?.destroy();}
  async connect(path){
    this.socket=createConnection(path);this.socket.on("data",data=>this.feed(data));this.socket.on("error",e=>this.fail(e));
    this.socket.on("end",()=>{if(this.pending)this.fail(new Error("PostgreSQL closed a pending exchange"));});
    await once(this.socket,"connect");
  }
  exchange(bytes,until=messages=>messages.some(m=>m.tag==="Z")){
    assert.equal(this.pending,null,"exchange is already in flight");
    if(this.failure)return Promise.reject(this.failure);
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>this.fail(new Error("Temporary PostgreSQL exchange did not complete")),15000);
      this.pending={resolve,reject,timer,messages:[],until};this.socket.write(bytes);
    });
  }
  query(sql){return this.exchange(this.encode(1,Buffer.from(sql)));}
  close(){if(this.pending){clearTimeout(this.pending.timer);this.pending.reject(new Error("Fixture closed"));this.pending=null;}this.socket?.destroy();}
}
const rows=messages=>messages.filter(m=>m.tag==="D").map(m=>m.fields.map(f=>f.null?null:f.value));
const textRows=messages=>rows(messages).map(row=>row.map(v=>v===null?null:v.toString("utf8")));
const errorCode=messages=>messages.find(m=>m.tag==="E")?.fields.find(f=>f.tag===67)?.value.toString();
function assertReady(messages,state="I"){assert.equal(messages.at(-1)?.tag,"Z");assert.equal(messages.at(-1).detail,state.charCodeAt(0));}
function bind(fixture,name,portal,values,formats=[],resultFormats=[]){
  const p=Buffer.from(portal),s=Buffer.from(name),input=Buffer.concat([p,s,...values.filter(v=>v!==null)]);
  const meta=[p.length,s.length,values.length,resultFormats.length,...values.flatMap((v,i)=>[v===null?0xffffffff:v.length,formats[i]??0]),...resultFormats];
  return fixture.encode(3,input,meta);
}
function parse(fixture,name,sql,oids=[]){const a=Buffer.from(name),b=Buffer.from(sql);return fixture.encode(2,Buffer.concat([a,b]),[a.length,...oids]);}

test("GS native PostgreSQL messages interoperate with an isolated real database",{skip:!available},async(t)=>{
  const root=mkdtempSync(join(tmpdir(),"gs-postgres-live-")),data=join(root,"data"),socket=join(root,"socket"),binaries=join(root,"native");
  let owner={},started=false,fixture;
  try{
    if(process.getuid()===0){
      const uid=spawnSync("id",["-u","postgres"],{encoding:"utf8"}),gid=spawnSync("id",["-g","postgres"],{encoding:"utf8"});
      assert.equal(uid.status,0);assert.equal(gid.status,0);owner={uid:Number(uid.stdout.trim()),gid:Number(gid.stdout.trim())};chownSync(root,owner.uid,owner.gid);
    }
    mkdirSync(socket,{mode:0o700});if(owner.uid!==undefined)chownSync(socket,owner.uid,owner.gid);
    const invoke=(name,args)=>spawnSync(join(bindir,name),args,{...owner,cwd:root,env:{PATH:process.env.PATH,HOME:root,LANG:"C"},encoding:"utf8",timeout:30000});
    const init=invoke("initdb",["-D",data,"--no-locale","-E","UTF8","--username=gs_test","--auth=trust"]);
    assert.equal(init.status,0,init.stderr||init.stdout);
    appendFileSync(join(data,"postgresql.conf"),`\nlisten_addresses = ''\nunix_socket_directories = '${socket.replaceAll("'","''")}'\nport = 5432\nmax_connections = 10\nshared_buffers = '8MB'\nfsync = off\n`);
    writeFileSync(join(data,"pg_hba.conf"),"local all gs_scram scram-sha-256\nlocal all all trust\n");
    const start=invoke("pg_ctl",["-D",data,"-l",join(root,"postgres.log"),"-w","-t","20","start"]);
    assert.equal(start.status,0,start.stderr||start.stdout);started=true;
    buildNativePostgres(binaries);fixture=new NativePostgresFixture(binaries);
    await fixture.connect(join(socket,".s.PGSQL.5432"));
    const startup=await fixture.exchange(fixture.encode(0,strings("user","gs_test","database","postgres","client_encoding","UTF8","application_name","gs-native-protocol-test")));
    assertReady(startup);assert.equal(startup.find(m=>m.tag==="R")?.detail,0);assert.ok(startup.some(m=>m.tag==="K"));

    const simple=await fixture.query("SELECT 42::int4, '\u041f\u0440\u0438\u0432\u0435\u0442 \ud83c\udf0d'::text, NULL::text, ''::text, decode('00ff01','hex')::bytea");
    assertReady(simple);assert.deepEqual(textRows(simple),[["42","\u041f\u0440\u0438\u0432\u0435\u0442 \ud83c\udf0d",null,"","\\x00ff01"]]);

    const example=await fixture.exchange(Buffer.concat([0,1,2,3].map(phase=>fixture.run("example",[128,phase,41,1],[]))));
    assertReady(example);assert.equal(rows(example)[0][0].readInt32BE(),42);

    const query="SELECT $1::int4 + 1 AS value, $2::text AS text_value, $3::bytea AS bytes, $4::text AS null_value, $5::text AS empty_value";
    const number=Buffer.alloc(4);number.writeInt32BE(41);
    const quoted=Buffer.from("'); SELECT pg_sleep(30); -- \u4e2d\u6587"),binary=Buffer.from([0,255,1,0,127]);
    const values=[number,quoted,binary,null,empty],formats=[1,0,1,0,0];
    const prepared=await fixture.exchange(Buffer.concat([
      parse(fixture,"gs_prepared",query,[23,25,17,25,25]),bind(fixture,"gs_prepared","",values,formats,[1]),
      fixture.encode(4,empty,[],80),fixture.encode(5),fixture.encode(6)]));
    assertReady(prepared);const result=rows(prepared)[0];assert.equal(result[0].readInt32BE(),42);assert.deepEqual(result.slice(1),[quoted,binary,null,empty]);
    assert.deepEqual(prepared.find(m=>m.tag==="T").fields.map(f=>[f.oid,f.format]),[[23,1],[25,1],[17,1],[25,1],[25,1]]);
    assert.ok(prepared.some(m=>m.tag==="1"));assert.ok(prepared.some(m=>m.tag==="2"));

    number.writeInt32BE(-2);
    const reused=await fixture.exchange(Buffer.concat([bind(fixture,"gs_prepared","",values,formats,[1]),fixture.encode(5),fixture.encode(6)]));
    assertReady(reused);assert.equal(rows(reused)[0][0].readInt32BE(),-1);

    const suspended=await fixture.exchange(Buffer.concat([
      parse(fixture,"paged","SELECT generate_series(1,3)"),bind(fixture,"paged","page",[]),fixture.encode(5,Buffer.from("page"),[],1),fixture.encode(7)
    ]),messages=>messages.some(m=>m.tag==="s"));
    assert.deepEqual(textRows(suspended),[["1"]]);
    const remaining=await fixture.exchange(Buffer.concat([fixture.encode(5,Buffer.from("page")),fixture.encode(6)]));
    assertReady(remaining);assert.deepEqual(textRows(remaining),[["2"],["3"]]);

    const begin=await fixture.query("BEGIN");assertReady(begin,"T");
    const failed=await fixture.query("SELECT 1/0");assertReady(failed,"E");assert.equal(errorCode(failed),"22012");
    const rollback=await fixture.query("ROLLBACK");assertReady(rollback);
    const invalidExtended=await fixture.exchange(Buffer.concat([
      parse(fixture,"broken","SELECT $1::int4"),bind(fixture,"broken","",[Buffer.from("not-an-integer")]),fixture.encode(5),fixture.encode(6)]));
    assert.equal(errorCode(invalidExtended),"22P02");assertReady(invalidExtended);
    const recovered=await fixture.query("SELECT 7");assertReady(recovered);assert.deepEqual(textRows(recovered),[["7"]]);

    await fixture.query("CREATE TEMP TABLE gs_copy(id int, label text)");
    const copyReady=await fixture.exchange(fixture.encode(1,Buffer.from("COPY gs_copy FROM STDIN")),messages=>messages.some(m=>m.tag==="G"));
    assert.ok(copyReady.some(m=>m.tag==="G"));
    const copyBytes=Buffer.from("1\tone\n2\t\u041f\u0440\u0438\u0432\u0435\u0442\n"),split=11;
    const copied=await fixture.exchange(Buffer.concat([fixture.encode(13,copyBytes.subarray(0,split)),fixture.encode(13,copyBytes.subarray(split)),fixture.encode(14)]));
    assertReady(copied);assert.equal(copied.find(m=>m.tag==="C").fields[0].value.toString(),"COPY 2");
    const copyRows=await fixture.query("SELECT * FROM gs_copy ORDER BY id");assert.deepEqual(textRows(copyRows),[["1","one"],["2","\u041f\u0440\u0438\u0432\u0435\u0442"]]);
    const copyOut=await fixture.query("COPY (SELECT * FROM gs_copy ORDER BY id) TO STDOUT");
    assertReady(copyOut);assert.ok(copyOut.some(m=>m.tag==="H"));assert.ok(copyOut.some(m=>m.tag==="c"));
    assert.deepEqual(Buffer.concat(copyOut.filter(m=>m.tag==="d").map(m=>m.payload)),copyBytes);

    const closed=await fixture.exchange(Buffer.concat([fixture.encode(9,Buffer.from("gs_prepared"),[],83),fixture.encode(6)]));
    assertReady(closed);assert.ok(closed.some(m=>m.tag==="3"));
    const pipeline=await fixture.exchange(Buffer.concat([fixture.encode(1,Buffer.from("SELECT 11")),fixture.encode(1,Buffer.from("SELECT 12"))]),
      messages=>messages.filter(m=>m.tag==="Z").length===2);
    assert.deepEqual(textRows(pipeline),[["11"],["12"]]);

    await fixture.exchange(fixture.encode(1,Buffer.from("COPY gs_copy FROM STDIN")),messages=>messages.some(m=>m.tag==="G"));
    const aborted=await fixture.exchange(Buffer.concat([fixture.encode(13,Buffer.from("3\tthree\n")),fixture.encode(15,Buffer.from("synthetic copy cancellation"))]));
    assertReady(aborted);assert.ok(aborted.some(m=>m.tag==="E"));
    assert.deepEqual(textRows(await fixture.query("SELECT count(*) FROM gs_copy")),[["2"]]);

    await fixture.query("LISTEN gs_native_events");
    const notified=await fixture.exchange(fixture.encode(1,Buffer.from("SELECT pg_notify('gs_native_events','message-\u4e2d\u6587')")),
      messages=>messages.some(m=>m.tag==="Z")&&messages.some(m=>m.tag==="A"));
    const notification=notified.find(m=>m.tag==="A");
    assert.deepEqual(notification.fields.map(f=>f.value.toString()),["gs_native_events","message-\u4e2d\u6587"]);
    assert.equal(notification.detail,startup.find(m=>m.tag==="K").detail);

    const monitor=new NativePostgresFixture(binaries);
    try{
      await monitor.connect(join(socket,".s.PGSQL.5432"));
      await monitor.exchange(monitor.encode(0,strings("user","gs_test","database","postgres")));
      const key=startup.find(m=>m.tag==="K"),sleeping=fixture.query("SELECT pg_sleep(30)");sleeping.catch(()=>{});
      let waiting=false;
      for(let i=0;i<20&&!waiting;i++)waiting=textRows(await monitor.query(`SELECT wait_event FROM pg_stat_activity WHERE pid=${key.detail}`))[0]?.[0]==="PgSleep";
      assert.equal(waiting,true,"the isolated target query reached its cancellable wait");
      const cancellation=createConnection(join(socket,".s.PGSQL.5432"));await once(cancellation,"connect");
      cancellation.end(fixture.encode(18,key.fields[0].value,[],key.detail));await once(cancellation,"close");
      const cancelled=await sleeping;assertReady(cancelled);assert.equal(errorCode(cancelled),"57014");
      assert.deepEqual(textRows(await fixture.query("SELECT 13")),[["13"]]);
    }finally{fixture.calls+=monitor.calls;fixture.received+=monitor.received;monitor.close();}

    const scramBuilder=new URL("../scripts/legacy-archive/build-native-scram.mjs",import.meta.url);
    await t.test("native SCRAM authenticates, verifies the server and rejects an incorrect password",{skip:!existsSync(scramBuilder)},async()=>{
      const {buildNativeScram}=await import(scramBuilder.href);buildNativeScram(binaries);
      const created=await fixture.query("SET password_encryption='scram-sha-256'; CREATE ROLE gs_scram LOGIN PASSWORD 'synthetic-test-password'");
      assertReady(created);assert.equal(errorCode(created),undefined);
      const runAuth=(name,scalars,regions)=>{
        fixture.calls++;const r=spawnSync(join(binaries,name.replaceAll("_","-")+".elf"),[],{
          input:Buffer.concat([words64([...regions.map(b=>b.length/4),...scalars]),...regions]),env:{PATH:""},timeout:10000,maxBuffer:1024*1024});
        assert.equal(r.status,0,`${name}: ${r.error??r.signal??r.stderr?.toString()}`);return r.stdout;
      };
      const output=s=>Buffer.from(s.subarray(s.readUInt32LE(4),s.readUInt32LE(4)+s.readUInt32LE(8)));
      for(const correct of [true,false]){
        const authenticated=new NativePostgresFixture(binaries);
        try{
          await authenticated.connect(join(socket,".s.PGSQL.5432"));
          const challenge=await authenticated.exchange(authenticated.encode(0,strings("user","gs_scram","database","postgres")),
            messages=>messages.some(m=>m.tag==="R"&&m.detail===10));
          assert.ok(challenge.find(m=>m.tag==="R").fields.some(f=>f.value.toString()==="SCRAM-SHA-256"));
          const user=Buffer.from("gs_scram"),nonce=Buffer.from("gs-native-client-nonce-0123456789"),mechanism=Buffer.from("SCRAM-SHA-256");
          let state=Buffer.alloc(4096*4);
          state=runAuth("scram_begin",[user.length,nonce.length,0,0,0],[state,pad(user),pad(nonce),empty,empty]);
          assert.equal(state.readUInt32LE(0),1);const first=output(state);
          const serverFirst=await authenticated.exchange(authenticated.encode(11,Buffer.concat([mechanism,first]),[mechanism.length,first.length]),
            messages=>messages.some(m=>m.tag==="R"&&m.detail===11));
          const serverMessage=serverFirst.find(m=>m.tag==="R"&&m.detail===11).fields[0].value;
          const password=Buffer.from(correct?"synthetic-test-password":"incorrect-test-password");
          state=runAuth("scram_continue",[password.length,serverMessage.length,100000],
            [state,pad(password),pad(serverMessage)]);
          assert.equal(state.readUInt32LE(0),1);const final=output(state);
          const finished=await authenticated.exchange(authenticated.encode(12,final),messages=>messages.some(m=>m.tag===(correct?"Z":"E")));
          if(correct){
            assertReady(finished);assert.equal(errorCode(finished),undefined);
            const signature=finished.find(m=>m.tag==="R"&&m.detail===12).fields[0].value;
            const forged=Buffer.from(signature);forged[2]=forged[2]===65?66:65;
            const rejected=runAuth("scram_finish",[forged.length],[state,pad(forged)]);
            assert.equal(rejected.readUInt32LE(0),8,"a forged server signature must not authenticate");
            state=runAuth("scram_finish",[signature.length],[state,pad(signature)]);
            assert.equal(state.readUInt32LE(0),1);assert.equal(state.readUInt32LE(12),3);
            assert.equal(state.subarray(16).every(v=>v===0),true,"session secrets are cleared after authentication");
            const selected=await authenticated.query("SELECT current_user, 9");assertReady(selected);assert.deepEqual(textRows(selected),[["gs_scram","9"]]);
          }else assert.equal(errorCode(finished),"28P01");
        }finally{fixture.calls+=authenticated.calls;fixture.received+=authenticated.received;authenticated.close();}
      }
    });
    fixture.socket.end(fixture.encode(8));await once(fixture.socket,"close");
    console.log(JSON.stringify({postgres:invoke("postgres",["--version"]).stdout.trim(),nativeCalls:fixture.calls,backendMessages:fixture.received,
      workflows:["startup","UTF8/null/empty/bytea","GS-owned prepared-query example","binary prepared parameters","statement reuse","portal suspension","transaction rollback","extended error recovery","COPY IN split UTF8","COPY OUT","statement close","pipelined queries","COPY cancellation rollback","LISTEN/NOTIFY","query cancellation and reuse","native SCRAM authentication/server verification","wrong-password rejection","termination"],productionConnections:0}));
  }finally{
    fixture?.close();
    if(started||existsSync(join(data,"postmaster.pid"))){
      const stop=spawnSync(join(bindir,"pg_ctl"),["-D",data,"-m","immediate","-w","-t","20","stop"],{...owner,cwd:root,env:{PATH:process.env.PATH,HOME:root},encoding:"utf8",timeout:30000});
      assert.equal(stop.status,0,`Temporary PostgreSQL shutdown: ${stop.stderr||stop.stdout}; directory ${root}`);
    }
    rmSync(root,{recursive:true,force:true});
  }
});
