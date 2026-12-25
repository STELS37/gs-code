import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {compileNative} from '../src/native-language.mjs';
import {emitNativeModule} from '../src/native-codegen.mjs';
import {timezoneSource,timezoneTargets,timezoneWasm} from '../scripts/build-native-timezone.mjs';
import {tzif,words,stamp,wasmSession,wasmCall} from './fixtures/native-timezone.mjs';
const program=compileNative(timezoneSource());
const {nativeFunctions:f}=await import('data:text/javascript,'+encodeURIComponent(emitNativeModule(program)));
const sessions=new Map(timezoneTargets.map(t=>[t.name,wasmSession(t,timezoneWasm(t,program))]));
const call=(name,b,args=[],capacity=64,options)=>wasmCall(sessions.get(name),[b],args,capacity,options);
const admit=b=>call('admit',b)[0];
const lookup=(b,utc)=>call('lookup',b,[utc]);
const local=(b,time,policy=0)=>call('local',b,[time,policy]);
const fixed=(offset=0,name='UTC')=>tzif({types:[{offset,dst:0,name}]});
const ny=tzif({footer:'EST5EDT,M3.2.0,M11.1.0'});
const secondHeader=54;
const designation=(b,s)=>b.subarray(Number(s[3]),Number(s[3]+s[4])).toString('ascii');

test('all timezone entries reproduce and import only memory',()=>{
 for(const target of timezoneTargets){const a=sessions.get(target.name).artifact;
  assert.ok(WebAssembly.validate(a.bytes));assert.deepEqual(timezoneWasm(target,program).bytes,a.bytes);
  assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(a.bytes)),[{module:'env',name:'memory',kind:'memory'}]);}
});
test('fixed TZif versions, negative seconds and civil endpoints',()=>{
 for(const version of [1,2,3,4]){const b=tzif({version});assert.equal(admit(b),1n);
  for(const utc of [-62167219200n,-1n,0n,253402300799n]){const r=lookup(b,utc);assert.equal(r[0],1n);assert.equal(r[5],utc);assert.equal(r[6],utc);}}
 assert.deepEqual(lookup(fixed(),-1n).slice(10,16),[1969n,12n,31n,23n,59n,59n]);
 assert.equal(lookup(fixed(3600,'XXX'),253402300799n)[0],3n);
 assert.equal(lookup(fixed(-3600,'XXX'),-62167219200n)[0],3n);
});
test('strict byte admission, magic, counts, versions and every truncation',()=>{
 const b=tzif({footer:'UTC0'});for(let n=0;n<b.length;n++)assert.notEqual(admit(b.subarray(0,n)),1n,'cut '+n);
 for(const [at,value] of [[0,0],[4,49],[secondHeader,0],[secondHeader+4,52],[b.length-1,0]]){const c=Buffer.from(b);c[at]=value;assert.equal(admit(c),2n);}
 for(const p of [secondHeader+36,secondHeader+40]){const c=Buffer.from(b);c.writeUInt32BE(0,p);assert.equal(admit(c),2n);}
 for(const p of [secondHeader+20,secondHeader+24,secondHeader+32,secondHeader+36,secondHeader+40]){const c=Buffer.from(b);c.writeUInt32BE(0xffffffff,p);assert.equal(admit(c),2n);}
 for(const value of [-1n,256n,9007199254740991n]){const c=words(b);c[0]=value;assert.equal(admit(c),2n);}
 assert.equal(admit(Buffer.concat([tzif({version:1}),Buffer.from([0])])),2n);
});
test('selected TZif block is authoritative; leap-aware semantics are explicitly unsupported',()=>{
 assert.equal(admit(tzif({leaps:[[0,1]]})),5n);
 const b=tzif({footer:'UTC0'});b[44+4]=17; // obsolete first-block DST flag is not interpreted
 assert.equal(admit(b),1n);
});
test('signed 64-bit transition ordering is exact before clipping',()=>{
 const types=[{offset:0,dst:0,name:'UTC'}];
 const b=tzif({times:[-(1n<<63n),-62167219201n,0n,253402300800n,(1n<<63n)-1n],types,footer:'UTC0'});
 assert.equal(admit(b),1n);assert.equal(lookup(b,0n)[1],0n);
 for(const times of [[1n,1n],[1n,0n],[1n<<62n,-(1n<<62n)],[-(1n<<63n)+1n,-(1n<<63n)]])assert.equal(admit(tzif({times,types})),2n);
 assert.equal(admit(tzif({times:[0n],indices:[1]})),2n);
});
test('type records, names and UT/standard indicators reject invalid representations',()=>{
 for(const types of [[{offset:-2147483648,dst:0,name:'UTC'}],[{offset:0,dst:2,name:'UTC'}]])assert.equal(admit(tzif({types})),2n);
 const b=tzif();for(const [at,value] of [[secondHeader+44+5,255],[secondHeader+44+6+3,65]]){const c=Buffer.from(b);c[at]=value;assert.equal(admit(c),2n);}
 for(const opts of [{std:[2]},{ut:[2]},{ut:[1]},{std:[0],ut:[1]}])assert.equal(admit(tzif(opts)),2n);
 assert.equal(admit(tzif({std:[1],ut:[1]})),1n);
 assert.equal(admit(tzif({types:[{offset:0,dst:0,name:''}]})),1n);
 assert.equal(lookup(fixed(0,'-00'),0n)[0],6n);
});
test('half-open transitions, type zero before history and unspecified future',()=>{
 const b=tzif({times:[100n,200n],indices:[1,0],types:[{offset:0,dst:0,name:'AAA'},{offset:3600,dst:1,name:'BBB'}]});
 for(const [utc,offset,status] of [[99n,0n,1n],[100n,3600n,1n],[199n,3600n,1n],[200n,0n,6n]]){
  const r=lookup(b,utc);assert.equal(r[0],status);assert.equal(r[1],offset);}
 assert.equal(local(b,0n)[0],6n,'truncated coverage must not claim uniqueness');
});
test('POSIX fixed names, seconds, signs and fully consumed grammar',()=>{
 for(const [footer,offset,name] of [['UTC0',0n,'UTC'],['<+0545>-5:45',20700n,'+0545'],['ABC1:02:03',-3723n,'ABC'],['XXX-24:59:59',89999n,'XXX']]){
  const b=tzif({footer}),r=lookup(b,0n);assert.equal(r[0],1n,footer);assert.equal(r[1],offset);assert.equal(designation(b,r),name);}
 for(const footer of ['UT0','<A>0','UTC','UTC25','UTC0:60','UTC0:00:60','UTC0x','UTC0 ','UTC0\0','<bad>0x','UTC0DST,foo,bar','UTC0DST,M0.1.0,M10.1.0','UTC0DST,M3.0.0,M10.1.0','UTC0DST,M3.1.7,M10.1.0'])assert.equal(admit(tzif({footer})),2n,footer);
 for(const footer of ['EST5EDT',':external'])assert.equal(lookup(tzif({footer}),0n)[0],5n);
});
test('northern and southern recurrence, negative DST, signed spills and permanent DST',()=>{
 for(const [footer,date,offset,dst] of [
 ['EST5EDT,M3.2.0,M11.1.0','2050-01-15T12:00:00Z',-18000n,0n],
 ['EST5EDT,M3.2.0,M11.1.0','2050-07-15T12:00:00Z',-14400n,1n],
 ['AEST-10AEDT,M10.1.0,M4.1.0/3','2050-01-15T12:00:00Z',39600n,1n],
 ['AEST-10AEDT,M10.1.0,M4.1.0/3','2050-07-15T12:00:00Z',36000n,0n],
 ['IST-1GMT0,M10.5.0,M3.5.0/1','2050-01-15T12:00:00Z',0n,1n],
 ['IST-1GMT0,M10.5.0,M3.5.0/1','2050-07-15T12:00:00Z',3600n,0n],
 ['XXX3EDT4,0/0,J365/23','2050-01-01T00:00:00Z',-14400n,1n],
 ['XXX3EDT4,0/0,J365/23','2050-12-31T23:59:59Z',-14400n,1n]]){
  const r=lookup(tzif({footer}),stamp(date));assert.deepEqual([r[0],r[1],r[2]],[1n,offset,dst],footer+' '+date);}
 const footer='<-03>3<-02>,M3.5.0/-2,M10.5.0/-1';assert.equal(admit(tzif({version:3,footer})),1n);assert.equal(admit(tzif({version:2,footer})),2n);
 for(const suffix of ['/168','/-168'])assert.equal(admit(tzif({footer:'AAA0BBB,M3.5.0'+suffix+',M10.5.0'})),2n);
});
test('Julian versus ordinal rules account for leap day and exact event boundary',()=>{
 const j=tzif({footer:'AAA0BBB,J60/0,J300/0'}),n=tzif({footer:'AAA0BBB,59/0,300/0'});
 assert.equal(lookup(j,stamp('2024-02-29T12:00:00Z'))[1],0n);assert.equal(lookup(n,stamp('2024-02-29T12:00:00Z'))[1],3600n);
 assert.equal(lookup(j,stamp('2024-03-01T00:00:00Z')-1n)[1],0n);assert.equal(lookup(j,stamp('2024-03-01T00:00:00Z'))[1],3600n);
});
test('footer must agree with final transition offset, designation and DST',()=>{
 for(const types of [[{offset:0,dst:0,name:'BAD'}],[{offset:1,dst:0,name:'UTC'}],[{offset:0,dst:1,name:'UTC'}]])assert.equal(admit(tzif({times:[0],types,footer:'UTC0'})),2n);
 const b=tzif({times:[0],footer:'UTC0'});assert.equal(admit(b),1n);assert.equal(lookup(b,0n)[0],1n);
});
test('local resolution rejects gaps and distinguishes both fold candidates',()=>{
 assert.equal(local(ny,stamp('2024-03-10T02:30:00Z'))[0],8n);
 const wall=stamp('2024-11-03T01:30:00Z'),early=stamp('2024-11-03T05:30:00Z'),late=stamp('2024-11-03T06:30:00Z');
 const r=local(ny,wall);assert.equal(r[0],7n);assert.deepEqual(r.slice(6,10),[wall,2n,early,late]);
 for(const [policy,utc] of [[1,early],[2,late]]){const s=local(ny,wall,policy);assert.equal(s[0],1n);assert.equal(s[5],utc);assert.equal(s[7],2n);}
 for(const wall of [stamp('2024-11-03T00:59:59Z'),stamp('2024-11-03T02:00:00Z')])assert.equal(local(ny,wall)[7],1n);
});
test('inverse offset candidates deduplicate types and preserve historical second offsets',()=>{
 const b=tzif({types:[{offset:1172,dst:0,name:'LMT'},{offset:1172,dst:1,name:'ALT'}]});
 const r=local(b,0n);assert.equal(r[0],1n);assert.equal(r[5],-1172n);assert.equal(r[7],1n);
 assert.equal(local(fixed(1,'XXX'),-62167219200n)[0],3n);
});
test('all small capacities fail safely and extra owned cells survive',()=>{
 for(let n=0;n<64;n++){const a=call('admit',ny,[],n);assert.equal(f.tz_status(a),4n);}
 const initial=Array(72).fill(444n);const r=call('lookup',ny,[0n],72,{initial});assert.deepEqual(r.slice(64),initial.slice(64));
 const memory=sessions.get('lookup').memory,run=sessions.get('lookup').run;new BigInt64Array(memory.buffer).fill(777n);const before=Buffer.from(memory.buffer).slice();
 for(const args of [[64,128,ny.length,136,0n],[64,0xfffffff8,ny.length,8192,0n]])assert.throws(()=>run(...args),WebAssembly.RuntimeError);
 assert.deepEqual(Buffer.from(memory.buffer),before);
});
test('batch admits once, preserves each status and matches independent scalar queries',()=>{
 const queries=[-62167219201n,-62167219200n,-1n,0n,stamp('2050-07-01T00:00:00Z'),253402300799n,253402300800n];
 const s=wasmCall(sessions.get('many'),[ny,queries],[],64+16*queries.length+3,{initial:Array(64+16*queries.length+3).fill(444n)});
 assert.equal(s[0],1n);assert.equal(s[16],BigInt(queries.length));assert.deepEqual(s.slice(-3),[444n,444n,444n]);
 queries.forEach((q,i)=>{const row=s.slice(64+16*i,80+16*i);if(q< -62167219200n||q>253402300799n)assert.equal(row[0],3n);else assert.deepEqual(row,lookup(ny,q).slice(0,16));});
 assert.equal(wasmCall(sessions.get('many'),[ny,queries],[],64)[0],4n);
 assert.equal(wasmCall(sessions.get('many'),[Buffer.from([0]),queries],[],64+16*queries.length)[0],2n);
});
test('source reference, transformed native result and immutable input agree',()=>{
 for(const [name,b,args] of [['admit',ny,[]],['lookup',ny,[stamp('2024-11-03T06:00:00Z')]],['local',ny,[stamp('2024-11-03T01:30:00Z'),0n]],['local',ny,[stamp('2024-03-10T02:30:00Z'),0n]]]){
  const input=words(b),initial=Array(64).fill(0n),copy=input.slice(),expected=f[sessions.get(name).target.entry](initial,input,...args);
  assert.deepEqual(call(name,b,args),expected);assert.deepEqual(input,copy);assert.deepEqual(initial,Array(64).fill(0n));}
});
test('real supplied zone files cover half-hour and date-line discontinuities',{skip:!existsSync('/usr/share/zoneinfo/Pacific/Apia')},()=>{
 for(const [zone,date,status] of [['Australia/Lord_Howe','2024-04-07T01:45:00Z',7],['Australia/Lord_Howe','2024-10-06T02:15:00Z',8],['Pacific/Apia','2011-12-30T12:00:00Z',8]])assert.equal(local(readFileSync('/usr/share/zoneinfo/'+zone),stamp(date))[0],BigInt(status));
});
