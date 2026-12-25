import test from 'node:test';
import assert from 'node:assert/strict';
import {compileNative} from '../src/native-language.mjs';
import {nativeGraphSchema} from '../src/native-program-codec.mjs';
import {emitNativeModule} from '../src/native-codegen.mjs';
import {compileNativeRecordBuffer} from '../src/native-record-buffer.mjs';
import {specializeNativeRecordContinuations} from '../src/native-record-continuations.mjs';
const helpers=`fn advance(s:ints)->ints = ints_set(s,0,99);
fn value(s:ints)->int = ints_get(s,0,0);
fn write(s:ints,n:int)->ints = ints_set(s,1,n);`;
function artifact(p,entry='main'){
 return compileNativeRecordBuffer(p,{fields:[{base:0,stride:8,offset:0,kind:'safe64'}],entries:[entry],relocatable:true,multiRegion:true,wordABI:true,preciseDomains:true});
}
async function reference(p){return (await import('data:text/javascript,'+encodeURIComponent(emitNativeModule(p)))).nativeFunctions;}
function run(a,name,regions,scalars=[]){
 const memory=new WebAssembly.Memory({initial:1}),m=new WebAssembly.Instance(new WebAssembly.Module(a.bytes),{env:{memory}}),view=new BigInt64Array(memory.buffer),args=[];let base=128;
 for(const region of regions){view.set(region,base/8);args.push(region.length,base);base+=8*region.length+128;}
 const before=view.slice();args.push(...scalars.map((v,i)=>a.wordSignatures[name].parameters[i]==='i64'?BigInt(v):Number(v)));
 m.exports[name+'$word'](...args);assert.deepEqual(view.slice(0,16),before.slice(0,16));assert.deepEqual(view.slice(16+regions[0].length),before.slice(16+regions[0].length));
 return Array.from(view.slice(16,16+regions[0].length));
}

test('observing a produced collection gets an execution-only continuation',async()=>{
 const p=compileNative(helpers+' fn main(s:ints)->ints = let next=advance(s) in value(next)==99?write(next,7):next;');
 const before=JSON.stringify(p),projection=specializeNativeRecordContinuations(p),a=artifact(p),f=await reference(p),g=await reference(projection.program);
 assert.ok(projection.cuts.length>0);assert.equal(JSON.stringify(p),before);assert.equal(specializeNativeRecordContinuations(p),projection);
 for(const initial of [[],[1n],[1n,2n],[0n,-2n,100n]]){assert.deepEqual(g.main(initial),f.main(initial));assert.deepEqual(run(a,'main',[initial]),f.main(initial));}
});
test('old scalar observations are captured before mutation, never read from new state',async()=>{
 const p=compileNative(helpers+' fn main(s:ints)->ints = let old=value(s) in let next=advance(s) in value(next)==old+98?write(next,old):next;'),f=await reference(p),a=artifact(p),projection=specializeNativeRecordContinuations(p);
 assert.ok(projection.cuts.some(c=>c.scalarCaptures>0));
 for(const initial of [[1n,2n],[1234n,0n],[-99n,33n]])assert.deepEqual(run(a,'main',[initial]),f.main(initial));
});
test('guarded branches, nested producers and readonly regions retain semantics',async()=>{
 const p=compileNative(helpers+`fn main(s:ints,b:ints,enabled:bool)->ints = !enabled?s:
 let a=advance(s) in value(a)!=99?a:let c=write(a,ints_get(b,0,0)) in value(c)==99?ints_set(c,2,42):c;`),f=await reference(p),a=artifact(p);
 for(const enabled of [false,true])for(const initial of [[],[4n],[4n,5n,6n]])assert.deepEqual(run(a,'main',[initial,[88n]],[enabled?1:0]),f.main(initial,[88n],enabled));
});
test('old collection aliases and repeated versions do not acquire unsafe ownership',()=>{
 const p=compileNative(helpers+`fn read_two(a:ints,b:ints)->int = value(a)+value(b);
 fn main(s:ints)->ints = let next=advance(s) in read_two(next,s)==100?next:s;`);
 assert.throws(()=>artifact(p),/old collection|mutable region aliases|physical projection/);
});
test('partial callees and scalar loops are not elided or eagerly captured',()=>{
 const p=compileNative(`fn partial(s:ints)->ints requires ints_len(s)>0 = ints_set(s,0,99);
 fn value(s:ints)->int = ints_get(s,0,0);
 fn main(s:ints)->ints = let next=partial(s) in value(next)==99?ints_set(next,1,1):next;`);
 assert.equal(specializeNativeRecordContinuations(p).cuts.length,0);assert.throws(()=>artifact(p));
 const q=compileNative(helpers+`fn step(v:int,i:int,s:ints)->int = u32_add(v,u32(ints_get(s,i,0)));
 fn costly(s:ints)->int = iterate(step,1000000000,0,s);
 fn main(s:ints)->ints = let next=advance(s) in value(next)==99?next:write(next,costly(s));`);
 assert.equal(specializeNativeRecordContinuations(q).cuts.length,0);assert.throws(()=>artifact(q));
});
test('existing projectable sources need no continuation and source names cannot collide',async()=>{
 const p=compileNative(helpers+' fn main(s:ints)->ints = write(advance(s),2);');assert.equal(specializeNativeRecordContinuations(p).program,p);
 const q=compileNative(helpers+`fn gs_record_continue_0(s:ints)->ints = s;
 fn main(s:ints)->ints = let next=advance(s) in value(next)==99?write(next,1):next;`),f=await reference(q),a=artifact(q);
 assert.deepEqual(run(a,'main',[[3n,4n]]),f.main([3n,4n]));
 const names=specializeNativeRecordContinuations(q).program.functions.map(fn=>fn.name);assert.equal(new Set(names).size,names.length);
});
test('shared producers create one continuation identity instead of occurrence expansion',()=>{
 let lets='let a0=advance(s) in ';for(let i=1;i<20;i++)lets+='let a'+i+'=value(a'+(i-1)+')==99?a'+(i-1)+':a'+(i-1)+' in ';
 const p=compileNative(helpers+' fn main(s:ints)->ints = '+lets+'value(a19)==99?write(a19,1):a19;',{schema:nativeGraphSchema});
 const projection=specializeNativeRecordContinuations(p);assert.ok(projection.cuts.length>0);assert.ok(projection.cuts.length<100);
 assert.ok(WebAssembly.validate(artifact(p).bytes));
});

test('automatic continuation helpers never become public exports when entries are implicit',()=>{
 const p=compileNative(helpers+' fn main(s:ints)->ints = let next=advance(s) in value(next)==99?write(next,1):next;');
 const a=compileNativeRecordBuffer(p,{fields:[{base:0,stride:8,offset:0,kind:'safe64'}],relocatable:true,multiRegion:true,wordABI:true,preciseDomains:true});
 const names=WebAssembly.Module.exports(new WebAssembly.Module(a.bytes)).map(e=>e.name);
 assert.ok(names.includes('main$word'));assert.ok(names.every(name=>!name.startsWith('gs_record_continue_')));
});

test('optional old observations controlled by a new-state predicate remain rejected',()=>{
 const p=compileNative(helpers+' fn main(s:ints)->ints = let next=advance(s) in value(next)==99?write(next,value(s)):next;');
 assert.throws(()=>artifact(p),/old collection|physical projection/);
});
