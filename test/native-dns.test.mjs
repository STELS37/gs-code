import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {compileNative,runNativeProgram} from '../src/native-language.mjs';
import {compileNativeLinuxExecutable} from '../src/native-machine-linux.mjs';
import {verifyNativeLinuxExecutable} from '../src/native-machine-linux-verify.mjs';
import {createNativeVerifier} from '../src/native-proof.mjs';
const source=['wire','dns'].map(x=>readFileSync(new URL('../src/stdlib/'+x+'.gs',import.meta.url),'utf8')).join('\n');
const program=compileNative(source);
const cat=(...xs)=>Buffer.concat(xs.map(x=>Buffer.from(x)));
function u16(...values){const b=Buffer.alloc(values.length*2);values.forEach((x,i)=>b.writeUInt16BE(x,2*i));return b;}
function u32(...values){const b=Buffer.alloc(values.length*4);values.forEach((x,i)=>b.writeUInt32BE(x,4*i));return b;}
function name(value){return !value||value==='.'?Buffer.from([0]):cat(...value.replace(/\.$/,'').split('.').map(x=>cat([Buffer.byteLength(x)],Buffer.from(x))),[0]);}
function query(value='example.com',type=1,id=0x1234){return cat(u16(id,0x0100,1,0,0,0),name(value),u16(type,1));}
const pointer=offset=>u16(0xc000+offset),question=query(),owner=name('example.com');
function rr(type,data,ownerBytes=pointer(12),ttl=300,cl=1){return cat(ownerBytes,u16(type,cl),u32(ttl),u16(data.length),data);}
function packet(records=[],{q=question,flags=0x8180,ns=[],additional=[]}={}){return cat(u16(q.readUInt16BE(0),flags,1,records.length,ns.length,additional.length),q.subarray(12),...records,...ns,...additional);}
function packed(input){const bytes=Buffer.from(input),out=Buffer.alloc(Math.ceil(bytes.length/4)*4);bytes.copy(out);return Array.from({length:out.length/4},(_,i)=>out.readUInt32LE(i*4));}
function unpack(words){const b=Buffer.alloc(words.length*4);words.forEach((x,i)=>b.writeUInt32LE(Number(x),i*4));return b;}
function invoke(fn,input,{q=question,id=0x1234,qtype=1,capacity,n=Buffer.byteLength(input),queryN=q.length}={}){
  input=Buffer.from(input);capacity??=48+(fn==='dns_query'?0:2*input.length)+1024;
  const args={s:Array(capacity).fill(0xa5a5a5a5n),[fn==='dns_query'?'name':'input']:packed(input).map(BigInt),n:BigInt(n)};
  if(fn==='dns_query')Object.assign(args,{id:BigInt(id),qtype:BigInt(qtype)});
  if(fn==='dns_response')Object.assign(args,{query:packed(q).map(BigInt),queryN:BigInt(queryN)});
  const words=runNativeProgram(program,fn,args),all=unpack(words),status=Number(words[0]??3n),start=Number(words[1]??0n),count=Number(words[2]??0n);
  return {status,output:status===1?all.subarray(start,start+count):Buffer.alloc(0),words,all,start,count};
}
function good(fn,input,expected,options){const r=invoke(fn,input,options);assert.equal(r.status,1,fn+' '+Buffer.from(input).toString('hex'));assert.deepEqual(r.output,expected);assert.equal(r.all.subarray(r.start+r.count).every(c=>c===0xa5),true,'unwritten byte tail');return r;}
const queryNames=['','.','example.com','example.com.','EXAMPLE.CoM','_service._tcp.example.com','a'.repeat(63)+'.b',Array(4).fill('x'.repeat(63)).join('.').slice(0,253),Array(127).fill('x').join('.')];
test('GS DNS query builder emits independent network-order fixtures and maximum names',()=>{
  assert.equal(question.toString('hex'),'123401000001000000000000076578616d706c6503636f6d0000010001');
  for(const host of queryNames)for(const type of [1,28,255])good('dns_query',Buffer.from(host),query(host,type),{qtype:type});
  for(const host of ['..','.a','a..b','a'.repeat(64),'a.'.repeat(128),Array(4).fill('x'.repeat(63)).join('.')]){const r=invoke('dns_query',host);assert.equal(r.status,2,host);assert.equal(r.count,0);}
  for(const [id,qtype] of [[-1,1],[65536,1],[1,0],[1,65536]])assert.equal(invoke('dns_query','a',{id,qtype}).status,4);
  assert.equal(invoke('dns_query','example.com',{capacity:48}).status,3);
});
const basic=packet([rr(1,Buffer.from([192,0,2,1])),rr(28,Buffer.from('20010db8000000000000000000000001','hex'))]);
const basicExpanded=packet([rr(1,Buffer.from([192,0,2,1]),owner),rr(28,Buffer.from('20010db8000000000000000000000001','hex'),owner)]);
test('GS DNS expands A/AAAA owner pointers and preserves packet identity',()=>{
  good('dns_decode',basic,basicExpanded);good('dns_response',basic,basicExpanded);
  good('dns_decode',basicExpanded,basicExpanded);
  for(const code of [0,2,3,5]){const value=packet([],{flags:0x8180|code});good('dns_response',value,value);}
  const root=query('.',2),rootPacket=packet([rr(2,pointer(12))],{q:root});
  good('dns_response',rootPacket,packet([rr(2,Buffer.from([0]),Buffer.from([0]))],{q:root}),{q:root});
});
// Every embedded-name fixture supplies independently assembled expanded
// RDATA. Binary bytes, TTL, class and non-name character case are retained.
const raw=Buffer.from([0xc0,12,0,255,65,90]);
const nameCases=[
  ...[2,3,4,5,7,8,9,12,39].map(type=>[type,pointer(12),owner]),
  [6,cat(pointer(12),pointer(12),u32(1,7200,300,86400,60)),cat(owner,owner,u32(1,7200,300,86400,60))],
  ...[14,17].map(type=>[type,cat(pointer(12),pointer(12)),cat(owner,owner)]),
  ...[15,18,21,36].map(type=>[type,cat(u16(10),pointer(12)),cat(u16(10),owner)]),
  [26,cat(u16(2),pointer(12),pointer(12)),cat(u16(2),owner,owner)],
  [33,cat(u16(1,5,443),pointer(12)),cat(u16(1,5,443),owner)],
  [13,cat([3],Buffer.from('CPU'),[2],Buffer.from('OS')),cat([3],Buffer.from('CPU'),[2],Buffer.from('OS'))],
  [16,cat([0,3],Buffer.from('TXT')),cat([0,3],Buffer.from('TXT'))],
  [35,cat(u16(1,2),[1,115,3,83,73,80,0],pointer(12)),cat(u16(1,2),[1,115,3,83,73,80,0],owner)],
  ...[24,46].map(type=>[type,cat(Buffer.alloc(18),pointer(12),raw),cat(Buffer.alloc(18),owner,raw)]),
  ...[30,47].map(type=>[type,cat(pointer(12),raw),cat(owner,raw)]),
  ...[64,65].map(type=>[type,cat(u16(1),pointer(12),raw),cat(u16(1),owner,raw)]),
  [65000,raw,raw]
];
test('GS DNS expands known embedded names and keeps opaque record data byte-exact',()=>{
  for(const [type,data,expanded] of nameCases){
    const input=packet([rr(type,data)]),expected=packet([rr(type,expanded,owner)]);
    good('dns_decode',input,expected);good('dns_decode',expected,expected);
  }
  const input=packet([rr(1,cat(pointer(12),u16(42)),pointer(12),300,3)]);
  good('dns_decode',input,packet([rr(1,cat(owner,u16(42)),owner,300,3)]));
  const ns=rr(2,pointer(12)),add=rr(1,Buffer.from([203,0,113,5]));
  good('dns_decode',packet([],{ns:[ns],additional:[add]}),packet([],{ns:[rr(2,owner,owner)],additional:[rr(1,Buffer.from([203,0,113,5]),owner)]}));
});
test('GS DNS caches only completed suffixes and supports pointer aliases and RDATA names',()=>{
  const q=query('www.example.com'),firstOffset=q.length;
  const alias=cat([5],Buffer.from('alias'),pointer(16));
  const first=rr(5,alias),rdataOffset=firstOffset+12;
  const secondOffset=firstOffset+first.length;
  const second=rr(1,Buffer.from([1,2,3,4]),pointer(rdataOffset));
  const third=rr(1,Buffer.from([5,6,7,8]),pointer(secondOffset));
  const input=packet([first,second,third],{q});
  const expected=packet([rr(5,name('alias.example.com'),name('www.example.com')),
    rr(1,Buffer.from([1,2,3,4]),name('alias.example.com')),
    rr(1,Buffer.from([5,6,7,8]),name('alias.example.com'))],{q});
  good('dns_decode',input,expected);good('dns_response',input,expected,{q});
  const q2=cat(u16(1,256,2,0,0,0),name('www.example.com'),u16(1,1),pointer(16),u16(28,1));
  const expected2=cat(u16(1,256,2,0,0,0),name('www.example.com'),u16(1,1),name('example.com'),u16(28,1));
  good('dns_decode',q2,expected2);
});
function mutated(b,position,value){const c=Buffer.from(b);c[position]=value;return c;}
const malformed=[];
function bad(input,label){malformed.push([input,label]);const r=invoke('dns_decode',input);assert.notEqual(r.status,1,label);assert.equal(r.count,0,label);}
test('GS DNS malformed compression, names, RDLENGTH and record counts fail without a prefix',()=>{
  for(const offset of [0,2,13,question.length,question.length+1,16383])bad(packet([rr(1,[1,2,3,4],pointer(offset))]),'pointer '+offset);
  bad(packet([rr(1,[1,2,3,4],cat([1,120],pointer(question.length)))]),'same-name cycle');
  bad(packet([rr(1,[1,2,3,4],Buffer.from([0xc0]))]),'short pointer');
  for(const byte of [64,128,191])bad(packet([rr(1,[1,2,3,4],Buffer.from([byte,0]))]),'reserved label '+byte);
  bad(packet([rr(1,[1,2,3])]),'short A');bad(packet([rr(28,Buffer.alloc(15))]),'short AAAA');
  bad(packet([rr(5,cat(pointer(12),[0]))]),'CNAME trailing byte');
  bad(packet([rr(6,cat(pointer(12),pointer(12),Buffer.alloc(19)))]),'short SOA');
  bad(packet([rr(15,[0,1])]),'MX missing name');
  bad(packet([rr(13,[2,65,66])]),'HINFO missing string');
  bad(packet([rr(16,[3,65])]),'TXT past span');bad(packet([rr(16,[])]),'TXT empty RDATA');
  bad(cat(basic,[0]),'trailing packet byte');bad(mutated(basic,6,255),'unavailable records');
  bad(mutated(basic,4,255),'unavailable questions');
  for(let length=0;length<basic.length;length++)bad(basic.subarray(0,length),'truncation '+length);
  const maxHost=Array(127).fill('x').join('.'),q=query(maxHost);
  bad(packet([rr(5,cat([1,120],pointer(12)))],{q}),'expanded name over 255');
  // A pointer into opaque RDATA is not a validated name boundary.
  const first=rr(65000,name('opaque.example'));
  bad(packet([first,rr(1,[1,2,3,4],pointer(question.length+12))]),'opaque RDATA boundary');
});
test('GS response matching checks ID, opcode, question, type and class before accepting truncation',()=>{
  const upper=query('EXAMPLE.COM');good('dns_response',basic,basicExpanded,{q:upper});
  for(const [p,v] of [[0,0x99],[2,1],[2,0x89],[4,1],[5,2],[13,120],[question.length-3,28],[question.length-1,3]]){
    const r=invoke('dns_response',mutated(basic,p,v));assert.equal(r.status,6,'mismatch at '+p);assert.equal(r.count,0);
  }
  const truncated=packet([],{flags:0x8380});truncated.writeUInt16BE(10,6);
  assert.equal(invoke('dns_response',truncated).status,5);
  assert.equal(invoke('dns_response',mutated(truncated,0,0x99)).status,6);
  assert.equal(invoke('dns_response',mutated(truncated,13,120)).status,6);
  for(const q of [Buffer.alloc(0),question.subarray(0,-1),mutated(question,12,192),mutated(question,2,129)])assert.equal(invoke('dns_response',basic,{q}).status,4);
  assert.equal(invoke('dns_response',basic,{queryN:question.length+100}).status,4);
});
test('GS DNS capacity failures and deterministic compressed record streams',()=>{
  const required=48+2*basic.length;
  for(const capacity of [0,1,2,47,48,required-1,required,required+3]){
    const r=invoke('dns_decode',basic,{capacity});assert.equal(r.words.length,capacity);if(capacity>=3){assert.equal(r.status,3);assert.equal(r.count,0);}
  }
  let state=0x4753444e;const next=()=>state=(Math.imul(state,1664525)+1013904223)>>>0;
  for(let round=0;round<48;round++){
    const records=[],expanded=[];
    for(let i=0;i<1+round%8;i++){
      const type=i%2?28:1,data=Buffer.from(Array.from({length:type===1?4:16},()=>next()>>>24)),ttl=next();
      records.push(rr(type,data,pointer(12),ttl));expanded.push(rr(type,data,owner,ttl));
    }
    const input=packet(records),expected=packet(expanded);good('dns_decode',input,expected);good('dns_response',input,expected);
  }
});
function frame(fn,input,{q=question,id=0x1234,qtype=1,capacity}={}){
  input=Buffer.from(input);capacity??=48+(fn==='dns_query'?0:2*input.length)+1024;
  const words=packed(input),qwords=packed(q);
  const header=fn==='dns_query'?[capacity,words.length,input.length,id,qtype]:fn==='dns_decode'?[capacity,words.length,input.length]:[capacity,words.length,qwords.length,input.length,q.length];
  const payload=fn==='dns_response'?[...words,...qwords]:words,b=Buffer.alloc(header.length*8+payload.length*4);
  header.forEach((v,i)=>b.writeBigUInt64LE(BigInt(v),8*i));payload.forEach((v,i)=>b.writeUInt32LE(v,header.length*8+i*4));return b;
}
test('GS DNS query/decode/response run in independently checked freestanding executables',{skip:process.platform!=='linux'||process.arch!=='x64'},()=>{
  const dir=mkdtempSync(join(tmpdir(),'gs-dns-'));let observations=0;
  try{
    for(const fn of ['dns_query','dns_decode','dns_response']){
      const entryDomains=Object.fromEntries(program.functions.find(f=>f.name===fn).parameters.filter(p=>p.type==='int').map(p=>[p.name,[0,65535]]));
      const regionOptions={kind:'u32',zeroOwned:true,entryDomains,outputSpan:{statusWord:0,startWord:1,lengthWord:2,successValue:1}};
      const a=compileNativeLinuxExecutable(program,fn,{regionOptions,isolate:true});
      assert.deepEqual(verifyNativeLinuxExecutable(program,fn,a.image,{regionOptions,isolate:true}),a.manifest);
      for(const key of ['interpreter','dynamicLinker','libc'])assert.equal(a.manifest.runtime[key],false);
      const file=join(dir,fn);writeFileSync(file,a.image,{mode:0o700});
      const launch=(input,options)=>spawnSync(file,[],{input:frame(fn,input,options),env:{PATH:''},timeout:10000,maxBuffer:1024*1024});
      const accept=(input,expected,options)=>{const r=launch(input,options);assert.equal(r.status,0,fn+' '+r.stderr.toString());assert.deepEqual(r.stdout,expected);observations++;};
      if(fn==='dns_query')for(const host of queryNames)for(const qtype of [1,28,255])accept(host,query(host,qtype),{qtype});
      else{
        accept(basic,basicExpanded);
        for(const [type,data,expanded] of nameCases)accept(packet([rr(type,data)]),packet([rr(type,expanded,owner)]));
        if(fn==='dns_decode')for(const [input,label] of malformed){const r=launch(input);assert.equal(r.status,3,label);assert.equal(r.stdout.length,0);observations++;}
        if(fn==='dns_response'){
          accept(basic,basicExpanded,{q:query('EXAMPLE.COM')});
          for(const input of [mutated(basic,0,0x99),packet([],{flags:0x8380}),mutated(basic,13,120)]){const r=launch(input);assert.equal(r.status,3);assert.equal(r.stdout.length,0);observations++;}
        }
      }
      const short=spawnSync(file,[],{input:frame(fn,'x').subarray(0,-1),timeout:10000});assert.equal(short.status,2);assert.equal(short.stdout.length,0);
      const corrupt=Buffer.from(a.image);corrupt[corrupt.length-1]^=1;assert.throws(()=>verifyNativeLinuxExecutable(program,fn,corrupt,{regionOptions,isolate:true}));
      console.log(fn,'ELF bytes',a.image.length);
    }
    console.log('native DNS observations',observations);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test('GS DNS public contracts preserve caller-owned extents',async()=>{
  const verifier=await createNativeVerifier({solver:'native'});
  try{const proof=await verifier.checkProgram(program);for(const name of ['dns_query','dns_decode','dns_response'])assert.equal(proof.functions.find(f=>f.name===name)?.status,'proven',name);}
  finally{await verifier.close();}
});
