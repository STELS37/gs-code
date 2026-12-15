// Same GS expression, same exact operands and update trace. Compare the
// host's flat array path with the admitted persistent state representation.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNative,evaluateNative,nativeArguments} from "../src/native-language.mjs";
import {nativeEqual,encodeNativeValue} from "../src/native-values.mjs";
import {describeNativeSequenceSharing} from "../src/native-persistent-sequence.mjs";
import {planNativeSequenceDelta} from "../src/native-sequence-delta.mjs";
const size=Number(process.argv[2]??100000),changes=Number(process.argv[3]??100),rounds=Number(process.argv[4]??7);
if(!Number.isSafeInteger(size)||size<1024||!Number.isSafeInteger(changes)||changes<1||!Number.isSafeInteger(rounds)||rounds<1)throw Error("Expected size >=1024, positive changes and rounds");
const fn=compileNative("fn edit(x:ints,i:int,v:int)->ints = ints_set(x,i,v);").functions[0];
const initial=Array.from({length:size},(_,i)=>BigInt(i)),trace=Array.from({length:changes},(_,i)=>[BigInt((i*7919)%size),-BigInt(i+1)]);
function trial(persistentSequences,retain=false){
  const env=nativeArguments(fn,{x:initial,i:0n,v:0n},{persistentSequences}),base=env.get("x"),versions=retain?[base]:null;
  const start=performance.now();
  for(const [i,v] of trace){
    env.set("i",i);env.set("v",v);
    const next=evaluateNative(fn.body,env);env.set("x",next);versions?.push(next);
  }
  const elapsedMs=performance.now()-start,final=env.get("x");
  return {elapsedMs,base,final,...(versions?{sharing:describeNativeSequenceSharing(versions)}:{})};
}
// Warm both paths. Alternate measurement order, compare exact results,
// and exclude admission, serialization, and diagnostic traversal.
trial(false);trial(true);
const results={flat:[],persistent:[]};
for(let i=0;i<rounds;i++){
  let a,b;
  if(i%2){b=trial(true);a=trial(false);}else{a=trial(false);b=trial(true);}
  assert.ok(nativeEqual(a.final,b.final));
  results.flat.push(a.elapsedMs);results.persistent.push(b.elapsedMs);
}
const flat=trial(false,true),persistent=trial(true,true);
assert.ok(nativeEqual(flat.final,persistent.final));
const last=persistent.final,base=persistent.base;
assert.deepEqual(encodeNativeValue(last),encodeNativeValue(flat.final));
const compact=planNativeSequenceDelta(base,last);
const median=xs=>{xs=[...xs].sort((a,b)=>a-b);return (xs[Math.floor((xs.length-1)/2)]+xs[Math.floor(xs.length/2)])/2;};
const flatMs=median(results.flat),persistentMs=median(results.persistent);
console.log(JSON.stringify({status:"passed",size,changes,rounds,
  evaluation:{flatMs,persistentMs,ratio:flatMs/persistentMs},
  sharing:{flat:flat.sharing,persistent:persistent.sharing,cellRatio:flat.sharing.physicalCells/persistent.sharing.physicalCells},
  compactEdits:compact?.edits.length??null,compactBytes:compact?Buffer.byteLength(JSON.stringify(compact)):null,
  scope:"Same interpreted GS point-update expression. Timing excludes admission, external encoding and diagnostic traversal. Cells count retained array slots or unique leaf slots, not total memory bytes."},null,2));
