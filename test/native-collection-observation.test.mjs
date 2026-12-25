import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {compileNative,runNativeProgram} from '../src/native-language.mjs';
import {createNativeCertificate,verifyNativeCertificate,createNativeVerifier,normalizeNativeTotalObservation} from '../src/native-proof.mjs';
import {readRegisteredNativeSource} from '../src/selfhost/modules.mjs';
import {collectionLemmas,invalidCollectionLemmas} from '../integration/native-collection-observation/lemmas.mjs';
const options={timeoutMs:2000,maxWork:100000};
function prove(source,name='f'){
  const p=compileNative(source),original=JSON.stringify(p),r=createNativeCertificate(p,name,options);
  assert.equal(r.status,'proven',r.reason);assert.equal(r.certificate.method,'total-observation-equation');
  const check=verifyNativeCertificate(p,name,r.certificate,options);assert.equal(check.status,'verified',check.reason);
  assert.equal(JSON.stringify(p),original,'proof production cannot mutate the canonical program');return {p,r,check};
}

test('arbitrary-length collection observations compose total helpers and existing exact equations',()=>{
  for(const {name,source} of collectionLemmas){const {r}=prove(source);assert.ok(r.certificate.obligationHash,name);}
});
test('invalid indices, different coordinates, different arrays and wrong fallback laws are never certified',()=>{
  for(const {name,source} of invalidCollectionLemmas){
    const r=createNativeCertificate(source,'f',options);assert.notEqual(r.status,'proven',name);assert.equal(r.certificate,undefined,name);
  }
});
test('whole-sequence restoration and last-write identity include empty sequences and every index',()=>{
  for(const source of [
    'fn f(s:ints,i:int,v:int)->ints ensures result==s = ints_set(ints_set(s,i,v),i,ints_get(s,i,0));',
    'fn f(s:ints,i:int,a:int,b:int)->ints ensures result==ints_set(s,i,b) = ints_set(ints_set(s,i,a),i,b);',
    'fn f(s:seq(text),i:int,v:text)->seq(text) ensures result==s = seq_set(seq_set(s,i,v),i,seq_get(s,i,"fallback"));',
    'fn f(s:seq(record(n:int,ok:bool)),i:int,v:record(n:int,ok:bool))->seq(record(n:int,ok:bool)) ensures result==s = seq_set(seq_set(s,i,v),i,seq_get(s,i,record(n:0,ok:false)));'
  ])prove(source);
});
test('restoration equations agree with independent value evaluation at concrete boundary and huge indices',()=>{
  const source='fn restore(s:ints,i:int,v:int)->ints=ints_set(ints_set(s,i,v),i,ints_get(s,i,7)); fn last(s:ints,i:int,a:int,b:int)->ints=ints_set(ints_set(s,i,a),i,b);';
  const p=compileNative(source),indices=[-(10n**40n),-2n,-1n,0n,1n,2n,3n,10n**40n];
  for(const s of [[],[1n],[0n,-99n,10n**60n]])for(const i of indices)for(const v of [-17n,0n,10n**50n]){
    assert.deepEqual(runNativeProgram(p,'restore',{s,i,v}),s);
    const expected=s.slice();if(i>=0n&&i<BigInt(s.length))expected[Number(i)]=v;
    assert.deepEqual(runNativeProgram(p,'last',{s,i,a:123n,b:v}),expected);
  }
});
test('postconditions of helpers are not trusted in place of their actual total computation',()=>{
  const source='fn lie(s:ints,i:int,v:int)->ints ensures result==s = ints_set(s,i,v); fn f(s:ints,i:int,v:int)->ints ensures result==s = lie(s,i,v);';
  assert.notEqual(createNativeCertificate(source,'f',options).status,'proven');
  assert.deepEqual(runNativeProgram(compileNative(source),'f',{s:[0],i:0,v:1}),[1n]);
});
test('certificate replay binds helper bodies, source obligations, method and admissible witnesses',()=>{
  const source='fn put(s:ints,i:int,v:int)->ints=ints_set(s,i,v); fn f(s:ints,i:int,v:int)->ints requires i>=0 ensures ints_len(result)==ints_len(s) = put(s,i,v);';
  const {r}=prove(source);
  assert.equal(verifyNativeCertificate(source.replaceAll('s:ints','other:ints').replaceAll('ints_set(s,','ints_set(other,').replaceAll('ints_len(s)','ints_len(other)').replaceAll('put(s,','put(other,'),'f',r.certificate).status,'verified');
  assert.equal(verifyNativeCertificate(source.replace('=ints_set(s,i,v);','=ints_concat(s,ints(v));'),'f',r.certificate).status,'rejected');
  assert.equal(verifyNativeCertificate(source.replace('ints_len(result)==ints_len(s)','ints_len(result)==ints_len(s)+1'),'f',r.certificate).status,'rejected');
  for(const mutate of [c=>c.claim='unreachable',c=>c.method='unsupported-method',c=>c.refutation={},c=>c.domainWitness.$1='-1',c=>c.obligationHash='0'.repeat(64)]){
    const bad=structuredClone(r.certificate);mutate(bad);assert.equal(verifyNativeCertificate(source,'f',bad).status,'rejected');
  }
});
test('small proof budgets and unmet witness domains fail closed rather than acting as proof evidence',()=>{
  const source=collectionLemmas.find(x=>x.name==='pointwise-undo-write').source,{r}=prove(source);
  assert.notEqual(createNativeCertificate(source,'f',{maxWork:1}).status,'proven');
  assert.equal(verifyNativeCertificate(source,'f',r.certificate,{maxWork:1}).status,'rejected');
  const unreachable=source.replace('ensures','requires ints_len(s)<0 ensures');
  const result=createNativeCertificate(unreachable,'f',options);assert.notEqual(result.status,'proven');
  const onlyNonempty=source.replace('ensures','requires ints_len(s)>0 ensures');
  const nonempty=createNativeCertificate(onlyNonempty,'f',options);
  // This path does not invent a witness for unimplemented symbolic collections.
  if(nonempty.certificate)assert.equal(verifyNativeCertificate(onlyNonempty,'f',nonempty.certificate).status,'verified');
  else assert.equal(nonempty.status,'unknown');
});
test('normalization itself never erases a potentially partial invocation hidden in an overwritten value',()=>{
  const p=compileNative('fn bad(x:int)->int requires x>0 = x; fn f(s:ints,i:int,x:int)->ints=ints_set(ints_set(s,i,bad(x)),i,ints_get(s,i,0));');
  const root=p.functions.at(-1).body,normalized=normalizeNativeTotalObservation(root,{maxWork:100000});
  assert.equal(JSON.stringify(normalized),JSON.stringify(root));
});
test('ordinary verifier and persistent proof-cache replay use the same collection observation path',async t=>{
  const directory=mkdtempSync(join(tmpdir(),'gs-collection-certificate-'));t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const source=collectionLemmas.find(x=>x.name==='helper-length').source,p=compileNative(source);
  let certificate;
  for(let round=0;round<2;round++){
    const verifier=await createNativeVerifier({solver:'native',proofCacheDir:directory});
    try{
      const result=await verifier.checkProgram(p);assert.equal(result.functions.find(x=>x.name==='f').status,'proven');
      assert.equal(result.solverInitialized,false);
      const available=await verifier.certificate(p,'f');assert.equal(available.status,'available');
      assert.equal(verifyNativeCertificate(p,'f',available.certificate).status,'verified');
      if(round)assert.deepEqual(available.certificate,certificate);else certificate=available.certificate;
    }finally{await verifier.close();}
  }
});
test('repeated helper references share the semantic graph instead of enumerating collection contents',()=>{
  let source='fn h0(s:ints)->ints=s;';
  for(let i=1;i<=12;i++)source+=`fn h${i}(s:ints)->ints=ints_concat(h${i-1}(s),h${i-1}(s));`;
  source+='fn f(s:ints)->ints ensures ints_len(result)==4096*ints_len(s) = h12(s);';
  const {r}=prove(source);assert.ok(JSON.stringify(r.certificate).length<2048);
});
test('JSON compaction has a replayable size invariant; unproved header invariants remain explicitly unknown',()=>{
  const source=readRegisteredNativeSource('src/selfhost/json.gs')+`
fn compact_length(s:ints)->ints ensures ints_len(result)==ints_len(s) = json_validate_retain(s);
fn compact_status(s:ints)->int ensures result==json_status(s) = json_status(json_validate_retain(s));
fn compact_mode(s:ints)->int ensures result==json_mode(s) = json_mode(json_validate_retain(s));
fn compact_parent(s:ints)->int ensures result==json_parent(s) = json_parent(json_validate_retain(s));`;
  prove(source,'compact_length');
  const p=compileNative(source);
  for(const name of ['compact_status','compact_mode','compact_parent']){
    const result=createNativeCertificate(p,name,options);assert.equal(result.status,'unknown');assert.equal(result.certificate,undefined);
  }
});
test('wrong constant shifts cannot turn a universally quantified restore obligation into a sampled theorem',()=>{
  for(let difference=-8;difference<=8;difference++)if(difference!==0){
    const source=`fn f(s:ints,i:int,v:int,j:int)->int ensures result==ints_get(s,j,0)+(${difference}) = ints_get(ints_set(ints_set(s,i,v),i,ints_get(s,i,0)),j,0);`;
    assert.notEqual(createNativeCertificate(source,'f',options).status,'proven');
  }
});
