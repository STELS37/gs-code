import test from 'node:test';
import assert from 'node:assert/strict';
import {compileNative,validateNativeProgram} from '../src/native-language.mjs';
import {exportNativeComponent,linkNativeComponent} from '../src/native-components.mjs';
import {createNativeVerifier} from '../src/native-proof.mjs';
import {timezoneSource,timezoneWasm} from '../scripts/build-native-timezone.mjs';
import {tzif,stamp,wasmSession,wasmCall} from './fixtures/native-timezone.mjs';
const full=compileNative(timezoneSource());
const exported=exportNativeComponent(full,'tz_next_daily');
function application(){
 const local=compileNative('fn reminder(s:ints,b:ints,now:int)->ints ensures ints_len(result)==ints_len(s) = s;');
 const plan=linkNativeComponent(local,exported.program,exported.entry,{caller:'reminder'}),original=local.functions[0];
 const body={op:'call',type:'ints',callee:plan.entry,args:[...original.parameters.map(p=>({op:'var',type:p.type,name:p.name})),{op:'literal',type:'int',value:'9000'},{op:'literal',type:'int',value:'16'}]};
 const caller={name:original.name,parameters:original.parameters,resultType:original.resultType,requires:original.requires,ensures:original.ensures,body};
 return {program:validateNativeProgram({schema:local.schema,functions:[caller,...plan.declarations]}),plan};
}

test('a canonical component links into an unrelated application and preserves its shape proof',async()=>{
 const {program}=application(),target={entry:'reminder',domains:{now:[-62167219200,253402300799]}},artifact=timezoneWasm(target,program),session=wasmSession(target,artifact);
 const rules=tzif({footer:'EST5EDT,M3.2.0,M11.1.0'}),r=wasmCall(session,[rules],[stamp('2024-03-10T00:00:00Z')]);
 assert.equal(r[0],1n);assert.equal(r[5],stamp('2024-03-11T06:30:00Z'));
 assert.equal(program.functions.some(f=>f.name==='tz_next_daily'),false,'Receiving program uses canonical identities, not source project names');
 const verifier=await createNativeVerifier({solver:'native',timeoutMs:1000});
 try{const report=await verifier.checkProgram(program);assert.equal(report.functions.find(f=>f.name==='reminder').status,'proven');}finally{await verifier.close();}
});
test('linking another timezone operation reuses existing calendar and rule dependencies',()=>{
 const {program}=application(),lookup=exportNativeComponent(full,'tz_lookup');
 const linked=linkNativeComponent(program,lookup.program,lookup.entry),reused=linked.bindings.filter(b=>b.reused);
 assert.ok(reused.length>0,'Shared dependency roots must be reused');
 assert.equal(linked.declarations.length,1,'Only the new entry wrapper may be added; its entire dependency closure already exists');
 assert.ok(linked.declarations.length<lookup.functions);
 assert.equal(new Set([...program.functions,...linked.declarations].map(f=>f.name)).size,program.functions.length+linked.declarations.length);
 const again=exportNativeComponent(full,'tz_next_daily');assert.deepEqual(again,exported);
});
