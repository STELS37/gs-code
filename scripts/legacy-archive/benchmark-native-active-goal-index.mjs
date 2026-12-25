// Isolate the cost of selecting affected active tasks from the cost of
// compiling, loading historical baselines and proving their obligations.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {createNativeActiveGoalIndex,nativeActiveGoalFingerprint} from "../src/native-active-goal-index.mjs";
import {hashObject} from "../src/snapshot.mjs";

const count=Number(process.argv[2]??100000),functions=Number(process.argv[3]??256),
  changed=Number(process.argv[4]??1),rounds=Number(process.argv[5]??7);
if(![count,functions,changed,rounds].every(Number.isSafeInteger)||count<1||functions<2||changed<0||changed>functions||rounds<1)
  throw new Error("Expected positive task/function/round counts and a valid changed-function count");
const names=Array.from({length:functions},(_,i)=>"f"+i),before=new Map(names.map(name=>[name,hashObject(["execution",name,0])]));
const after=new Map(before);
for(let i=0;i<changed;i++)after.set(names[i],hashObject(["execution",names[i],1]));
const items=Array.from({length:count},(_,i)=>{
  const observed=i%5===0?[names[i%functions],names[(i+1)%functions]]:[names[i%functions]];
  const task={taskId:hashObject(["task",i]),functions:[...new Set(observed)].sort()};
  return {...task,fingerprint:nativeActiveGoalFingerprint(task,before)};
});
const index=createNativeActiveGoalIndex(),buildStart=performance.now();
for(const item of items)index.add(item,before);
const buildMs=performance.now()-buildStart;
function scan(executions){
  // Conservative comparator: do not charge the old path for cloning and
  // sorting every active descriptor before computing its fingerprint.
  return items.filter(item=>nativeActiveGoalFingerprint(item,executions)!==item.fingerprint).map(item=>item.taskId).sort();
}
const expected=scan(after),same=scan(before);
assert.deepEqual(index.select(after).ids,expected);assert.deepEqual(same,[]);
const samples={scan:[],indexed:[],unchangedScan:[],unchangedIndex:[]};
function measure(mode,fn,expected){
  const cpu=process.cpuUsage(),start=performance.now(),result=fn();
  const elapsedMs=performance.now()-start,used=process.cpuUsage(cpu);
  assert.deepEqual(result,expected);
  samples[mode].push({elapsedMs,cpuMs:(used.user+used.system)/1000});
}
for(let i=0;i<rounds;i++){
  const cases=[
    ["scan",()=>scan(after),expected],["indexed",()=>index.select(after).ids,expected],
    ["unchangedScan",()=>scan(before),same],["unchangedIndex",()=>index.select(before).ids,same]];
  if(i%2)cases.reverse();
  for(const args of cases)measure(...args);
}
const median=xs=>{const a=xs.slice().sort((a,b)=>a-b),m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
const medians=Object.fromEntries(Object.entries(samples).map(([name,rows])=>[name,
  Object.fromEntries(["elapsedMs","cpuMs"].map(key=>[key,median(rows.map(r=>r[key]))]))]));
const {ids,...selection}=index.select(after),{ids:ignored,...unchangedSelection}=index.select(before);
console.log(JSON.stringify({tasks:count,functions,changed,rounds,affected:ids.length,reused:count-ids.length,buildMs,
  bindingBytes:Buffer.byteLength(JSON.stringify({functions:[...before].sort((a,b)=>a[0]<b[0]?-1:1),reused:[]})),
  dependencyEdges:items.reduce((n,item)=>n+item.functions.length,0),selection,unchangedSelection,medians,
  scope:"Synthetic active descriptors with real canonical fingerprint calculation, identical selected task IDs checked against exhaustive scan on every run. The index is built once and maintained across revisions by production receipt replay. Scan excludes old full snapshot cloning and sorting. Timings isolate selection, not compilation, verification, disk or end-to-end editing. Shared binding bytes count only the dictionary extension at activation, not task receipts."},null,2));
