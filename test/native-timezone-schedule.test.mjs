import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {compileNative} from '../src/native-language.mjs';
import {emitNativeModule} from '../src/native-codegen.mjs';
import {timezoneSource,timezoneTargets,timezoneWasm} from '../scripts/build-native-timezone.mjs';
import {tzif,words,stamp,wasmSession,wasmCall} from './fixtures/native-timezone.mjs';
const program=compileNative(timezoneSource()),target=timezoneTargets.find(t=>t.name==='daily'),session=wasmSession(target,timezoneWasm(target,program));
const {nativeFunctions:f}=await import('data:text/javascript,'+encodeURIComponent(emitNativeModule(program)));
const daily=(b,now,second,budget=16)=>wasmCall(session,[b],[now,second,budget]);
const ny=tzif({footer:'EST5EDT,M3.2.0,M11.1.0'});
function expect(b,now,second,wanted,budget=16){const r=daily(b,now,second,budget);assert.equal(r[0],1n);assert.equal(r[5],wanted);assert.ok(r[5]>now);assert.equal(r[13]*3600n+r[14]*60n+r[15],BigInt(second));return r;}

test('fixed-clock schedule is strictly future and handles negative epoch seconds',()=>{
 const b=tzif();expect(b,0n,0,86400n);expect(b,-1n,0,0n);expect(b,-86401n,0,-86400n);expect(b,0n,1,1n);
 const seconds=tzif({types:[{offset:1172,dst:0,name:'LMT'}]});expect(seconds,0n,0,86400n-1172n);
});
test('spring gap is skipped without changing the requested wall-clock time',()=>{
 expect(ny,stamp('2024-03-10T00:00:00Z'),2*3600+30*60,stamp('2024-03-11T06:30:00Z'));
});
test('fold schedules the second occurrence when the first has already passed',()=>{
 expect(ny,stamp('2024-11-03T05:00:00Z'),5400,stamp('2024-11-03T05:30:00Z'));
 expect(ny,stamp('2024-11-03T05:30:00Z'),5400,stamp('2024-11-03T06:30:00Z'));
 expect(ny,stamp('2024-11-03T05:45:00Z'),5400,stamp('2024-11-03T06:30:00Z'));
 expect(ny,stamp('2024-11-03T06:30:00Z'),5400,stamp('2024-11-04T06:30:00Z'));
});
test('the middle candidate of a three-way fold is not lost by earliest/latest compression',()=>{
 const b=tzif({times:[0,3600],indices:[1,2],types:[{offset:7200,dst:0,name:'AAA'},{offset:3600,dst:0,name:'BBB'},{offset:0,dst:0,name:'CCC'}],footer:'CCC0'});
 expect(b,0n,4500,900n);expect(b,1000n,4500,4500n);
});
test('backward date-line jumps can schedule an earlier civil date without missing the next UTC event',()=>{
 const b=tzif({times:[0],indices:[1],types:[{offset:172800,dst:0,name:'OLD'},{offset:0,dst:0,name:'UTC'}],footer:'UTC0'});
 const r=expect(b,-2n,43200,43200n);assert.deepEqual(r.slice(10,13),[1970n,1n,1n]);
});
test('interval budget exhaustion is explicit and does not assert impossibility',()=>{
 const now=stamp('2024-03-10T00:00:00Z');assert.equal(daily(ny,now,9000,0)[0],9n);
 const one=daily(ny,now,9000,1);assert.equal(one[0],9n);assert.equal(one[16],1n);
 const two=expect(ny,now,9000,stamp('2024-03-11T06:30:00Z'),2);assert.equal(two[16],2n);
});
test('unknown rules and supported calendar exhaustion are not approximated',()=>{
 const b=tzif({times:[0]});assert.equal(daily(b,-1n,1)[0],6n);
 assert.equal(daily(tzif({footer:'EST5EDT'}),0n,1)[0],5n);
 assert.equal(daily(tzif(),253402300799n,0)[0],3n);
});
test('source and native scheduling agree on synthetic and pathological transition rules',()=>{
 for(const b of [ny,tzif({footer:'XXX3EDT4,0/0,J365/23'}),tzif({footer:'AAA0BBB,M3.5.0/-2,M10.5.0/167'})]){
  const now=stamp('2050-03-20T00:00:00Z'),s=Array(64).fill(0n);assert.deepEqual(daily(b,now,5400,8),f.tz_next_daily(s,words(b),now,5400n,8n));
 }
});
test('half-hour gaps and a skipped civil date use the same interval solver',{skip:!existsSync('/usr/share/zoneinfo/Pacific/Apia')},()=>{
 expect(readFileSync('/usr/share/zoneinfo/Australia/Lord_Howe'),stamp('2024-10-05T15:00:00Z'),8100,stamp('2024-10-06T15:15:00Z'));
 expect(readFileSync('/usr/share/zoneinfo/Pacific/Apia'),stamp('2011-12-30T09:00:00Z'),43200,stamp('2011-12-30T22:00:00Z'));
});
