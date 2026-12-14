import test from "node:test";
import assert from "node:assert/strict";
import {compileNativeTensorRecurrent,createNativeTensorRecurrentSession,describeNativeTensorRecurrentSessions,stepNativeTensorRecurrentBatch,orderedNativeDeltaHead,orderedNativeGDNHead} from "../src/native-tensor-recurrent.mjs";
import {createTensorBackend,tensorBackendCapabilities,isTensorLinearBackend} from "../src/native-tensor-backend.mjs";
const f=Math.fround;
let seed=0x4532e13;
const values=(n,magnitude=.4)=>Float32Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed/2**32-.5)*magnitude;});
const backends=()=>tensorBackendCapabilities().supported;
const parameters=model=>Object.fromEntries(Object.entries(model.parameterShapes).map(([name,s])=>[name,name==="norm"?new Float32Array(s[0]).fill(1):values(s.reduce((a,b)=>a*b,1))]));
function oracleHead(q,k,v,prior,coeff){
  const d=q.length,[beta,decay,qi,ki,scale,score]=coeff,next=new Float32Array(d*d),out=new Float32Array(d);
  for(let row=0;row<d;row++){
    let p=0,y=0;
    for(let col=0;col<d;col++){p=f(p+f(prior[col*d+row]*k[col]));y=f(y+f(prior[col*d+row]*q[col]));}
    const update=f(f(v[row]*beta)-f(f(f(p*beta)*decay)*ki));
    out[row]=f(f(f(f(y*decay)*qi)*scale)+f(update*score));
    for(let col=0;col<d;col++){
      const x=f(f(prior[col*d+row]*decay)+f(update*f(k[col]*ki)));
      next[col*d+row]=Math.max(-1e6,Math.min(1e6,x));
    }
  }
  return {next,out};
}
test("delta SIMD preserves each ordered value-row recurrence, exact alias and tails",()=>{
  for(const d of [1,7,8,15,16,17,128]){
    const q=values(d),k=values(d),v=values(d),prior=values(d*d,3e6),coeff=new Float32Array([.7,.8,1.1,1.2,.3,.25]);
    q[0]=-0;k[d-1]=2**-149;
    const expected=oracleHead(q,k,v,prior,coeff);
    for(const backend of backends().filter(b=>!isTensorLinearBackend(b)))for(const alias of [false,true]){
      const old=prior.slice(),next=alias?old:new Float32Array(d*d),out=new Float32Array(d),hw=createTensorBackend(backend);
      if(!hw.deltaHead?.(q,k,v,old,next,out,coeff))orderedNativeDeltaHead(q,k,v,old,next,out,coeff);
      assert.deepEqual(next,expected.next,backend+" d="+d);assert.deepEqual(out,expected.out);
      if(!alias)assert.deepEqual(old,prior);
    }
  }
});
test("official GDN decay, retrieval, update and readout preserve ordered arithmetic and aliases",()=>{
  for(const d of [1,7,8,15,16,17,128]){
    const q=values(d),k=values(d),v=values(d),prior=values(d*d,3e6),coeff=new Float32Array([.7,.8,0,0,.3,0]);
    const [beta,decay,,,scale]=coeff,next=prior.map(x=>f(x*decay)),out=new Float32Array(d);
    for(let row=0;row<d;row++){
      let retrieved=0;for(let col=0;col<d;col++)retrieved=f(retrieved+f(next[col*d+row]*k[col]));
      const delta=f(f(v[row]-retrieved)*beta);
      let y=0;for(let col=0;col<d;col++){const j=col*d+row;next[j]=f(next[j]+f(k[col]*delta));y=f(y+f(next[j]*q[col]));}
      out[row]=f(y*scale);
    }
    for(const backend of backends().filter(b=>!isTensorLinearBackend(b)))for(const alias of [false,true]){
      const old=prior.slice(),actual=alias?old:new Float32Array(d*d),y=new Float32Array(d),hw=createTensorBackend(backend);
      if(!hw.deltaHead?.(q,k,v,old,actual,y,coeff,1))orderedNativeGDNHead(q,k,v,old,actual,y,coeff);
      assert.deepEqual(actual,next,backend+" d="+d);assert.deepEqual(y,out);
      if(!alias)assert.deepEqual(old,prior);
    }
  }
});
test("recurrent explicit layouts, causal convolution and full state are batch/split/backend invariant",()=>{
  for(const variant of ["gdn-contiguous-v1","ik-grouped-v1"])for(const config of [{hiddenSize:4,keyHeads:2,valueHeads:4,headWidth:3,convKernel:3},{hiddenSize:5,keyHeads:1,valueHeads:2,headWidth:17,convKernel:1}]){
    const model=compileNativeTensorRecurrent({...config,variant}),p=parameters(model),x=values(5*config.hiddenSize);
    const reference=createNativeTensorRecurrentSession(model),r=reference.step(x,p,{backend:"js"}),expected=reference.exportState();
    for(const backend of backends()){
      const b=createNativeTensorRecurrentSession(model),actual=b.step(x,p,{backend});
      assert.deepEqual(actual.data,r.data,backend);assert.deepEqual(b.exportState(),expected,backend);
      const s=createNativeTensorRecurrentSession(model),split=[];
      for(let i=0;i<5;i++){const t=s.step(x.subarray(i*config.hiddenSize,(i+1)*config.hiddenSize),p,{backend});split.push(...t.data);}
      assert.deepEqual(split,[...r.data],backend);const {matrix,history,length}=s.exportState();
      assert.deepEqual(matrix,expected.matrix);assert.deepEqual(history,expected.history);assert.equal(length,5);
      assert.equal(actual.metrics.stateMatrixCopyBytes,0);
      assert.equal(actual.metrics.stateBytes,model.stateBytes);
    }
  }
});
test("fork, checkpoint restore and failed step share immutable state and preserve revision",()=>{
  const model=compileNativeTensorRecurrent({hiddenSize:4,keyHeads:1,valueHeads:2,headWidth:5}),p=parameters(model),x=values(4);
  const root=createNativeTensorRecurrentSession(model);
  const empty=root.fork(),first=root.step(x,p,{backend:"js",expectedRevision:0}),checkpoint=root.fork(),before=root.exportState();
  assert.equal(describeNativeTensorRecurrentSessions([root,checkpoint]).stateBytes,model.stateBytes);
  assert.equal(describeNativeTensorRecurrentSessions([root,checkpoint]).sharedStateSavingsBytes,model.stateBytes);
  assert.equal(empty.describe().length,0);
  assert.throws(()=>root.step(x,p,{expectedRevision:0}),/stale revision/);
  assert.throws(()=>root.step([0,0,NaN,0],p),/nonfinite/);
  const changed={...p,a:p.a.slice()};changed.a[0]+=1;
  assert.throws(()=>root.step(x,changed),/different parameters/);
  assert.deepEqual(root.exportState(),before);
  const mutable=root.exportState();mutable.matrix.fill(0);assert.deepEqual(root.exportState(),before);
  const y=values(4),next=root.step(y,p),alternate=checkpoint.fork();
  assert.deepEqual(alternate.step(y,p).data,next.data);
  assert.equal(checkpoint.describe().length,1);
  root.restore(checkpoint,{expectedRevision:2});
  assert.deepEqual(root.exportState().matrix,before.matrix);assert.equal(root.describe().length,1);
  assert.deepEqual(root.step(y,p).data,next.data);
  root.reset();assert.equal(root.describe().length,0);assert.ok(root.exportState().matrix.every(x=>x===0));
  assert.deepEqual(root.step(x,p,{backend:"js"}).data,first.data);
  const other=createNativeTensorRecurrentSession(compileNativeTensorRecurrent(model.config));
  assert.throws(()=>root.restore(other),/incompatible/);
});
test("recurrent configuration rejects inconsistent heads and shapes",()=>{
  assert.throws(()=>compileNativeTensorRecurrent({hiddenSize:4,keyHeads:2,valueHeads:3,headWidth:4}),/dimensions/);
  const model=compileNativeTensorRecurrent({hiddenSize:4,keyHeads:1,valueHeads:2,headWidth:4}),p=parameters(model),s=createNativeTensorRecurrentSession(model);
  assert.throws(()=>s.step([1,2,3],p),/length/);
  assert.throws(()=>s.step([1,2,3,4],{...p,conv:[0]}),/conv length/);
  assert.equal(s.describe().length,0);
});

test("recurrent projection batches preserve each sequence and reject partial publication",()=>{
  for(const variant of ["gdn-contiguous-v1","ik-grouped-v1"]){
    const model=compileNativeTensorRecurrent({hiddenSize:5,keyHeads:2,valueHeads:4,headWidth:3,convKernel:3,variant}),p=parameters(model);
    for(const backend of backends()){
      const a=createNativeTensorRecurrentSession(model),b=createNativeTensorRecurrentSession(model);
      b.step(values(10),p,{backend});
      const refA=a.fork(),refB=b.fork(),input=values(20),x=input.subarray(0,5),y=input.subarray(5),
        expected=[refA.step(x,p,{backend}),refB.step(y,p,{backend})],
        result=stepNativeTensorRecurrentBatch([{session:a,hidden:x},{session:b,hidden:y}],p,{backend});
      assert.equal(result.metrics.joinedInputBytes,0);assert.equal(result.metrics.tokens,4);
      assert.deepEqual(result.results[0].data,expected[0].data);assert.deepEqual(result.results[1].data,expected[1].data);
      for(const [actual,ref] of [[a,refA],[b,refB]]){const x=actual.exportState(),y=ref.exportState();delete x.revision;delete y.revision;assert.deepEqual(x,y);}
      const snapshots=[a.exportState(),b.exportState()];
      assert.throws(()=>stepNativeTensorRecurrentBatch([{session:a,hidden:x},{session:b,hidden:y,expectedRevision:0}],p,{backend}),/stale revision/);
      assert.throws(()=>stepNativeTensorRecurrentBatch([{session:a,hidden:x},{session:b,hidden:y.map(()=>Infinity)}],p,{backend}),/nonfinite/);
      assert.deepEqual([a.exportState(),b.exportState()],snapshots);
    }
  }
});

test("recurrent causal forest projects once and inherits only a proven root state",()=>{
  const model=compileNativeTensorRecurrent({hiddenSize:5,keyHeads:2,valueHeads:4,headWidth:3,convKernel:3}),p=parameters(model);
  for(const backend of backends()){
    const seed=createNativeTensorRecurrentSession(model);seed.step(values(10),p,{backend});
    const shared=values(15),left=values(10),right=values(5),
      ref=seed.fork(),a=seed.fork(),b=seed.fork(),c=seed.fork();
    const prefix=ref.step(shared,p,{backend}),ra=ref.fork(),rb=ref.fork(),
      expected=[prefix,ra.step(left,p,{backend}),rb.step(right,p,{backend})],
      requests=[{session:a,hidden:shared},{session:b,hidden:left,parent:0},{session:c,hidden:right,parent:0}];
    const result=stepNativeTensorRecurrentBatch(requests,p,{backend});
    assert.equal(result.metrics.tokens,6);
    for(const [i,s] of [a,b,c].entries()){
      assert.deepEqual(result.results[i].data,expected[i].data);
      const actual=s.exportState(),reference=[ref,ra,rb][i].exportState();
      delete actual.revision;delete reference.revision;assert.deepEqual(actual,reference);
    }
    const roots=[a,b,c].map(s=>s.exportState());
    assert.throws(()=>stepNativeTensorRecurrentBatch([{session:a,hidden:left,parent:1},{session:b,hidden:right}],p,{backend}),/invalid recurrent parent/);
    assert.throws(()=>stepNativeTensorRecurrentBatch([{session:a,hidden:left},{session:b,hidden:right,parent:0}],p,{backend}),/incompatible recurrent parent state/);
    assert.deepEqual([a,b,c].map(s=>s.exportState()),roots);
  }
});
