// Compare symbolic elimination at every measurement to reuse of one
// compiled plan. Both paths run the same exact layout evaluator.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {compileNativeComposition,resolveNativeComposition} from "../src/native-visual-composition.mjs";
const count=Number(process.argv[2]??24),rounds=Number(process.argv[3]??60);
if(!Number.isSafeInteger(count)||count<2||!Number.isSafeInteger(rounds)||rounds<1)throw new Error("Expected positive benchmark dimensions");
const children=Array.from({length:count},(_,i)=>({id:"item_"+i}));
const ids=children.map(c=>c.id),v=name=>({op:"var",type:"int",name}),n=x=>({op:"literal",type:"int",value:String(x)});
const expr=(op,a,b,type="int")=>({op,type,args:[a,b]}),eq=(a,b)=>expr("eq",a,b,"bool");
const relations=[];
for(let i=0;i<count;i++){
  const id=ids[i],a=v(id+".left"),b=v(id+".right");
  relations.push(eq(expr("mul",n(count),expr("sub",b,a)),v("frame.width")));
  relations.push(eq(a,i?v(ids[i-1]+".right"):n(0)));
  relations.push(eq(v(id+".top"),n(0)));
}
const variants=[{minWidth:0,relations}];
const compile=()=>compileNativeComposition(children,variants,12),plan=compile();
const measure=sizes=>new Map(sizes.map((s,i)=>[s.id,40+i%5*11+Math.floor(400/s.width)]));
const run=(p,w)=>resolveNativeComposition(p,ids,w,measure);
const timed=fn=>{const start=performance.now(),value=fn();return {value,ms:performance.now()-start};};
const samples=[];
for(let i=0;i<rounds;i++){
  const width=count*70+i*13;
  let a,b;
  if(i%2){a=timed(()=>run(compile(),width));b=timed(()=>run(plan,width));}
  else{b=timed(()=>run(plan,width));a=timed(()=>run(compile(),width));}
  assert.deepEqual(a.value,b.value);assert.equal(b.value.status,"placed");
  assert.equal(b.value.placements.at(-1).x+b.value.placements.at(-1).width,width);
  samples.push({full:a.ms,reused:b.ms});
}
const median=xs=>{const a=[...xs].sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
const a=median(samples.map(s=>s.full)),b=median(samples.map(s=>s.reused));
console.log(JSON.stringify({objects:count,relations:relations.length,rounds,medianMs:{recompile:a,reused:b},ratio:a/b,
  parity:"identical integer placements and diagnostics",scope:"Same affine compiler and evaluator; includes symbolic solve only in recompile case, synthetic intrinsic measurements, no paint/IPC, not an authoring-token or end-to-end GUI benchmark."},null,2));
