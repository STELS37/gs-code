import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync,readdirSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createSocket} from 'node:dgram';
import {createServer,createConnection} from 'node:net';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import {buildNativeNetwork} from '../scripts/legacy-archive/build-native-network.mjs';
import {compileNative} from '../src/native-language.mjs';
import {compileNativeLinuxExecutable} from '../src/native-machine-linux.mjs';
import {createNativeVerifier} from '../src/native-proof.mjs';
const linux=process.platform==='linux'&&process.arch==='x64';
const hash=b=>createHash('sha256').update(b).digest('hex');
const question=Buffer.from('123401000001000000000000076578616d706c6503636f6d0000010001','hex');
const owner=question.subarray(12,25);
const answer=Buffer.concat([Buffer.from('c00c000100010000012c0004','hex'),Buffer.from([192,0,2,1])]);
const response=Buffer.concat([Buffer.from('123481800001000100000000','hex'),question.subarray(12),answer]);
const expanded=Buffer.concat([response.subarray(0,question.length),owner,answer.subarray(2)]);
function padded(input){const b=Buffer.alloc(Math.ceil(input.length/4)*4);input.copy(b);return b;}
function frame(regions,scalars,{capacity=2048,owned}={}){
  const buffers=regions.map(padded),header=[owned?owned.length/4:capacity,...buffers.map(b=>b.length/4),...scalars],b=Buffer.alloc(8*header.length);
  header.forEach((v,i)=>b.writeBigUInt64LE(BigInt(v),8*i));return Buffer.concat([b,...(owned?[owned]:[]),...buffers]);
}
function runner(bundle){
  const entries=new Map(bundle.artifacts.map(a=>[a.name,join(bundle.directory,a.file)]));
  return (name,regions,scalars,options)=>{
    const r=spawnSync(entries.get(name),[],{input:frame(regions,scalars,options),env:{PATH:''},timeout:10000,maxBuffer:8*1024*1024});
    assert.equal(r.status,0,name+': '+r.stderr.toString());return r.stdout;
  };
}
function outcome(bytes){assert.ok(bytes.length>=8);const status=bytes.readUInt32LE(0),length=bytes.readUInt32LE(4);assert.equal(bytes.length,8+length);return {status,payload:bytes.subarray(8)};}
test('native network bundle is content-addressed, idempotent and detects artifact corruption',{skip:!linux},()=>{
  const dir=mkdtempSync(join(tmpdir(),'gs-network-bundle-'));
  try{
    const bundle=buildNativeNetwork(dir);assert.equal(bundle.artifacts.length,9);
    assert.equal(buildNativeNetwork(dir).identity,bundle.identity);
    assert.deepEqual(readdirSync(dir),[bundle.identity]);
    for(const a of bundle.artifacts){const path=join(bundle.directory,a.file);assert.equal(hash(readFileSync(path)),a.sha256);assert.ok(statSync(path).mode&0o111);}
    for(const s of bundle.sources)assert.equal(hash(readFileSync(join(bundle.directory,s.file))),s.sha256);
    const call=runner(bundle),host=Buffer.from('example.com');
    assert.deepEqual(call('dns_query',[host],[host.length,0x1234,1]),question);
    assert.equal(call('net_address',[Buffer.from('2001:0DB8::1')],[12,2,0],{capacity:48}).toString(),'2001:db8::1');
    for(const [value,status] of [[response,1],[Buffer.from('123483800001000100000000076578616d706c6503636f6d0000010001','hex'),5],[Buffer.from(response.map((b,i)=>i===0?0xff:b)),6],[response.subarray(0,-1),2]]){
      const result=outcome(call('dns_response_envelope',[value,question],[value.length,question.length]));
      assert.equal(result.status,status);assert.deepEqual(result.payload,status===1?expanded:Buffer.alloc(0));
    }
    const path=join(bundle.directory,bundle.artifacts[0].file),original=readFileSync(path),broken=Buffer.from(original);broken[broken.length-1]^=1;writeFileSync(path,broken);
    assert.throws(()=>buildNativeNetwork(dir),/Existing ELF differs/);writeFileSync(path,original);
    assert.equal(buildNativeNetwork(dir).identity,bundle.identity);
    assert.deepEqual(readdirSync(dir),[bundle.identity]);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test('native GS query, truncation outcome, TCP framing and response verification compose over loopback sockets',{skip:!linux,timeout:20000},async()=>{
  const dir=mkdtempSync(join(tmpdir(),'gs-network-loopback-'));
  let server,udp,client,stream;const connections=new Set();let peerError;
  try{
    const call=runner(buildNativeNetwork(dir));
    server=createServer(socket=>{
      connections.add(socket);socket.on('close',()=>connections.delete(socket));socket.on('error',e=>{peerError=e;});
      let pending=Buffer.alloc(0),sent=false;
      socket.on('data',chunk=>{
        pending=Buffer.concat([pending,chunk]);if(sent||pending.length<2||pending.length<2+pending.readUInt16BE(0))return;
        sent=true;
        try{assert.deepEqual(pending.subarray(2),question);}catch(e){peerError=e;socket.destroy();return;}
        const framed=Buffer.alloc(2+response.length);framed.writeUInt16BE(response.length);response.copy(framed,2);
        socket.write(framed.subarray(0,1));
        setImmediate(()=>{if(socket.destroyed)return;socket.write(framed.subarray(1,7));setImmediate(()=>{if(!socket.destroyed)socket.end(framed.subarray(7));});});
      });
    });
    server.listen(0,'127.0.0.1');await once(server,'listening');const port=server.address().port;
    udp=createSocket('udp4');udp.on('message',(message,peer)=>{
      try{assert.deepEqual(message,question);}catch(e){peerError=e;return;}
      const truncated=Buffer.from(question);truncated.writeUInt16BE(0x8380,2);truncated.writeUInt16BE(1,6);udp.send(truncated,peer.port,peer.address);
    });
    udp.bind(port,'127.0.0.1');await once(udp,'listening');
    client=createSocket('udp4');client.bind(0,'127.0.0.1');await once(client,'listening');
    const name=Buffer.from('example.com'),wireQuery=call('dns_query',[name],[name.length,0x1234,1]);
    const received=once(client,'message',{signal:AbortSignal.timeout(5000)});client.send(wireQuery,port,'127.0.0.1');
    const [truncated,peer]=await received;assert.equal(peer.address,'127.0.0.1');assert.equal(peer.port,port);
    const retry=outcome(call('dns_response_envelope',[truncated,wireQuery],[truncated.length,wireQuery.length]));
    assert.equal(retry.status,5);assert.equal(retry.payload.length,0);
    let state=call('dns_tcp_init',[],[],{capacity:128}),transportBytes=0;
    stream=createConnection({host:'127.0.0.1',port});stream.setTimeout(5000,()=>stream.destroy(new Error('DNS loopback transport timed out')));await once(stream,'connect');
    const done=new Promise((resolve,reject)=>{
      stream.on('error',reject);stream.on('data',chunk=>{
        try{state=call('dns_tcp_feed',[chunk],[chunk.length],{owned:state});transportBytes+=state.readUInt32LE(32);}
        catch(error){reject(error);stream.destroy();}
      });stream.on('end',resolve);
    });
    stream.write(call('dns_tcp_encode',[wireQuery],[wireQuery.length]));await done;
    if(peerError)throw peerError;
    assert.equal(state.readUInt32LE(0),1);assert.equal(transportBytes,response.length+2);
    const wireReply=state.subarray(state.readUInt32LE(4),state.readUInt32LE(4)+state.readUInt32LE(8));assert.deepEqual(wireReply,response);
    const result=outcome(call('dns_response_envelope',[wireReply,wireQuery],[wireReply.length,wireQuery.length]));assert.equal(result.status,1);assert.deepEqual(result.payload,expanded);
  }finally{
    stream?.destroy();for(const socket of connections)socket.destroy();client?.close();udp?.close();
    if(server?.listening)await new Promise(resolve=>server.close(resolve));
    rmSync(dir,{recursive:true,force:true});
  }
});
test('native DNS handles protocol-size packets, long pointer chains and expanded packets beyond 64 KiB',{skip:!linux},()=>{
  const dir=mkdtempSync(join(tmpdir(),'gs-network-boundaries-'));
  try{
    const call=runner(buildNativeNetwork(dir));
    const pair=(input,expected)=>{
      const result=call('dns_decode',[input],[input.length],{capacity:48+2*input.length+Math.ceil(expected.length/4)});
      assert.equal(result.length,expected.length);assert.equal(hash(result),hash(expected));
    };
    const records=[],expandedRecords=[];
    for(let i=0;i<1000;i++){
      const record=Buffer.alloc(16);record.writeUInt16BE(0xc000+(i===0?12:question.length+16*(i-1)));record.writeUInt16BE(1,2);record.writeUInt16BE(1,4);
      record.writeUInt32BE(i,6);record.writeUInt16BE(4,10);record.set([192,0,(i>>8)&255,i&255],12);
      records.push(record);expandedRecords.push(Buffer.concat([owner,record.subarray(2)]));
    }
    const header=Buffer.from(question);header.writeUInt16BE(0x8180,2);header.writeUInt16BE(1000,6);
    pair(Buffer.concat([header,...records]),Buffer.concat([header,...expandedRecords]));
    const opaque=Buffer.alloc(65535-question.length);opaque.writeUInt16BE(0xc00c);opaque.writeUInt16BE(65000,2);opaque.writeUInt16BE(1,4);opaque.writeUInt16BE(opaque.length-12,10);
    for(let i=12;i<opaque.length;i++)opaque[i]=(i*37)&255;
    header.writeUInt16BE(1,6);pair(Buffer.concat([header,opaque]),Buffer.concat([header,owner,opaque.subarray(2)]));
    const labels=[63,63,63,61].map(n=>Buffer.concat([Buffer.from([n]),Buffer.alloc(n,97)])),largeName=Buffer.concat([...labels,Buffer.from([0])]);
    const largeQuestion=Buffer.concat([question.subarray(0,12),largeName,question.subarray(-4)]),soa=Buffer.from('c00c00060001000000000018c00cc00c0000000000000000000000000000000000000000','hex');
    const count=Math.floor((65535-largeQuestion.length)/soa.length);largeQuestion.writeUInt16BE(0x8180,2);largeQuestion.writeUInt16BE(count,6);
    const fixed=Buffer.from(soa.subarray(2,12));fixed.writeUInt16BE(2*largeName.length+20,8);
    const expandedSoa=Buffer.concat([largeName,fixed,largeName,largeName,Buffer.alloc(20)]);
    pair(Buffer.concat([largeQuestion,...Array(count).fill(soa)]),Buffer.concat([largeQuestion,...Array(count).fill(expandedSoa)]));
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test('the DNS application example compiles to checked GS-native executables',{skip:!linux},async()=>{
  const dir=mkdtempSync(join(tmpdir(),'gs-dns-example-'));
  const source=['../src/stdlib/wire.gs','../src/stdlib/dns.gs','../examples/native-dns.gs'].map(p=>readFileSync(new URL(p,import.meta.url),'utf8').replace(/^import\s+std\/[^\n]*\n?/gm,'')).join('\n'),program=compileNative(source);
  const verifier=await createNativeVerifier({solver:'native'});
  try{
    const proof=await verifier.checkProgram(program);
    for(const name of ['lookup_query','lookup_reply']){
      assert.equal(proof.functions.find(f=>f.name===name)?.status,'proven');
      const entryDomains=Object.fromEntries(program.functions.find(f=>f.name===name).parameters.filter(p=>p.type==='int').map(p=>[p.name,[0,65535]]));
      const a=compileNativeLinuxExecutable(program,name,{isolate:true,regionOptions:{kind:'u32',zeroOwned:true,entryDomains,outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}}});
      const file=join(dir,name);writeFileSync(file,a.image,{mode:0o700});
      const input=name==='lookup_query'?frame([Buffer.from('example.com')],[11,0x1234,4]):frame([response,question],[response.length,question.length]);
      const r=spawnSync(file,[],{input,env:{PATH:''},timeout:10000});assert.equal(r.status,0,r.stderr.toString());
      if(name==='lookup_query')assert.deepEqual(r.stdout,question);else assert.deepEqual(outcome(r.stdout),{status:1,payload:expanded});
    }
  }finally{await verifier.close();rmSync(dir,{recursive:true,force:true});}
});
