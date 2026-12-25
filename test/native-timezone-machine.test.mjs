import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {compileNative} from '../src/native-language.mjs';
import {emitNativeModule} from '../src/native-codegen.mjs';
import {compileNativeLinuxExecutable} from '../src/native-machine-linux.mjs';
import {verifyNativeLinuxExecutable} from '../src/native-machine-linux-verify.mjs';
import {timezoneSource,timezoneTargets,timezoneOptions,buildTimezoneArtifacts} from '../scripts/build-native-timezone.mjs';
import {tzif,words,cells,stamp,inputFrame,outputFrames} from './fixtures/native-timezone.mjs';
const linux=process.platform==='linux'&&process.arch==='x64',program=compileNative(timezoneSource());
const {nativeFunctions:f}=await import('data:text/javascript,'+encodeURIComponent(emitNativeModule(program)));
const target=name=>timezoneTargets.find(t=>t.name===name),ny=tzif({footer:'EST5EDT,M3.2.0,M11.1.0'});
let directory,bundle;
before(()=>{if(!linux)return;directory=mkdtempSync(join(tmpdir(),'gs-timezone-machine-'));bundle=buildTimezoneArtifacts(directory);
 for(const name of ['lookup','many','local']){const t=target(name),a=compileNativeLinuxExecutable(program,t.entry,timezoneOptions(t,{residentCapacity:1048576}));writeFileSync(join(directory,name+'-resident'),a.image,{mode:0o700});}
});
after(()=>{if(directory)rmSync(directory,{recursive:true,force:true});});
function run(name,input,resident=false){const result=spawnSync(join(directory,resident?name+'-resident':'gs-timezone-'+name+'.elf'),[],{input,env:{PATH:'',TZ:'Pacific/Honolulu'},timeout:20000,maxBuffer:16*1024*1024});assert.equal(result.error,undefined);assert.equal(result.signal,null);return result;}

test('every timezone ELF image replays, rejects mutation and needs no host runtime',{skip:!linux},()=>{
 assert.equal(bundle.artifacts.length,timezoneTargets.length*2);
 for(const a of bundle.artifacts.filter(a=>a.format==='elf')){const image=readFileSync(join(directory,a.file)),t=target(a.name),options=timezoneOptions(t);
  assert.equal(a.runtime.interpreter,false);assert.equal(a.runtime.libc,false);assert.equal(a.runtime.dynamicLinker,false);assert.equal(a.runtime.isolation.noNewPrivileges,true);
  assert.equal(createHash('sha256').update(image).digest('hex'),a.sha256);assert.equal(verifyNativeLinuxExecutable(program,t.entry,image,options).status,'reproduced');
  assert.deepEqual(compileNativeLinuxExecutable(program,t.entry,options).image,image);
  for(const at of [0,image.length-1]){const changed=Buffer.from(image);changed[at]^=1;assert.throws(()=>verifyNativeLinuxExecutable(program,t.entry,changed,options));}
 }
});
test('freestanding scalar and inverse execution match the original GS source',{skip:!linux},()=>{
 for(const [name,b,scalars] of [['admit',ny,[]],['daily',ny,[stamp('2024-11-03T05:45:00Z'),5400,16]],['daily',ny,[stamp('2024-03-10T00:00:00Z'),9000,1]],['lookup',ny,[stamp('2050-07-01T00:00:00Z')]],['local',ny,[stamp('2024-03-10T02:30:00Z'),0]],['local',ny,[stamp('2024-11-03T01:30:00Z'),2]],['lookup',Buffer.from([0]),[0]],['lookup',tzif({leaps:[[0,1]]}),[0]]]){
  const r=run(name,inputFrame([b],scalars));assert.equal(r.status,0);assert.deepEqual(cells(r.stdout),f[target(name).entry](Array(64).fill(0n),words(b),...scalars.map(BigInt)));
 }
});
test('resident requests recover after semantic errors and domain admission failures',{skip:!linux},()=>{
 const cases=[[Buffer.from([0]),0n],[ny,-62167219201n],[ny,stamp('2050-07-01T00:00:00Z')],[tzif({footer:'EST5EDT'}),0n],[ny,0n]];
 const r=run('lookup',Buffer.concat(cases.map(([b,t])=>inputFrame([b],[t]))),true);assert.equal(r.status,0);const frames=outputFrames(r.stdout);assert.equal(frames.length,cases.length);
 cases.forEach(([b,t],i)=>{if(i===1){assert.equal(frames[i].status,3);assert.equal(frames[i].bytes.length,0);}else{assert.equal(frames[i].status,0);assert.deepEqual(cells(frames[i].bytes),f.tz_lookup(Array(64).fill(0n),words(b),t));}});
});
test('batch ELF reuses admitted rules and all rows survive resident framing',{skip:!linux},()=>{
 const q=[-1n,0n,stamp('2050-07-01T00:00:00Z'),253402300800n],capacity=64+16*q.length;
 const one=inputFrame([ny,q],[],capacity),r=run('many',Buffer.concat([one,one]),true);assert.equal(r.status,0);
 const expected=f.tz_lookup_many(Array(capacity).fill(0n),words(ny),q),frames=outputFrames(r.stdout);assert.equal(frames.length,2);
 for(const frame of frames){assert.equal(frame.status,0);assert.deepEqual(cells(frame.bytes),expected);}
});
test('short capacities, unsafe framing and non-byte input fail without output corruption',{skip:!linux},()=>{
 for(const capacity of [0,1,16,63]){const r=run('admit',inputFrame([ny],[],capacity));assert.equal(r.status,0);assert.equal(f.tz_status(cells(r.stdout)),4n);}
 const valid=inputFrame([ny],[0]);for(const cut of [1,7,15,23,valid.length-1]){const r=run('lookup',valid.subarray(0,cut));assert.equal(r.status,2);assert.equal(r.stdout.length,0);}
 const invalid=words(ny);invalid[0]=256n;const r=run('admit',inputFrame([invalid]));assert.equal(r.status,0);assert.equal(cells(r.stdout)[0],2n);
});
