import test from 'node:test';
import assert from 'node:assert/strict';
import {compileNative} from '../src/native-language.mjs';
import {createNativeVerifier,createNativeCertificate} from '../src/native-proof.mjs';
import {specializeNativeRecordContinuations} from '../src/native-record-continuations.mjs';
import {timezoneSource,timezoneTargets} from '../scripts/build-native-timezone.mjs';

test('native proof kernel establishes workspace-length preservation for every public timezone entry',async()=>{
 const program=compileNative(timezoneSource()),v=await createNativeVerifier({solver:'native',timeoutMs:1000});
 try{for(const candidate of [program,specializeNativeRecordContinuations(program).program]){
  const report=await v.checkProgram(candidate),byName=new Map(report.functions.map(fn=>[fn.name,fn]));
  for(const target of timezoneTargets){const f=byName.get(target.entry);assert.equal(f.status,'proven',target.entry);assert.equal(f.proofMethod,'collection-construction');}
 }}finally{await v.close();}
});
test('wrong workspace-length theorem is never reported as proven',async()=>{
 const wrong=timezoneSource().replaceAll('ensures ints_len(result)==ints_len(s)','ensures ints_len(result)==ints_len(s)+1');
 const v=await createNativeVerifier({solver:'native',timeoutMs:1000});
 try{const report=await v.check(wrong),names=new Set(timezoneTargets.map(t=>t.entry));for(const f of report.functions.filter(f=>names.has(f.name)))assert.notEqual(f.status,'proven');}
 finally{await v.close();}
});
// A successful construction proof is not silently relabeled as a portable
// certificate. The observed exporter gap is recorded in research evidence;
// this test accepts either a future proof exporter or today's explicit unknown.
test('portable certificate export reports its actual evidence status',()=>{
 const p=compileNative(timezoneSource());for(const t of timezoneTargets){const r=createNativeCertificate(p,t.entry,{timeoutMs:1000,maxWork:100000});assert.ok(['unknown','proven'].includes(r.status));if(r.status==='proven')assert.ok(r.certificate);else assert.equal(r.certificate,undefined);}
});
