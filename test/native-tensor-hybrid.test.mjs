import test from "node:test";
import assert from "node:assert/strict";
import {compileNativeTensorHyperconnection,runNativeTensorHyperconnection,combineNativeTensorHyperconnection} from "../src/native-tensor-qwen4-wide.mjs";
import {compileNativeTensorCausalConv,createNativeTensorCausalConvSession,describeNativeTensorCausalConvSessions} from "../src/native-tensor-qwen4-wide.mjs";
import {compileNativeTensorPLE,hashNativeTensorPLE,createNativeTensorPLESession,describeNativeTensorPLESessions} from "../src/native-tensor-qwen4-wide.mjs";
import {tensorBackendCapabilities} from "../src/native-tensor-backend.mjs";
const f=Math.fround,sig=x=>f(1/f(1+f(Math.exp(-x)))),silu=x=>f(x/f(1+f(Math.exp(-x))));
let seed=0x182d3;
const values=n=>Float32Array.from({length:n},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed/2**32-.5)*2;});
const bindings=model=>Object.fromEntries(Object.entries(model.parameterShapes).map(([name,shape])=>[name,values(shape.reduce((a,b)=>a*b,1))]));
function mm(a,b,m,k,n){
  const y=new Float32Array(m*n);
  for(let i=0;i<m;i++)for(let j=0;j<n;j++)for(let t=0;t<k;t++)y[i*n+j]=f(y[i*n+j]+f(a[i*k+t]*b[t*n+j]));
  return y;
}
function norm(x,h,w,eps){
  const y=new Float32Array(x.length);
  for(let i=0;i<x.length;i+=h){
    let s=0;for(let j=0;j<h;j++)s=f(s+f(x[i+j]*x[i+j]));
    const denom=f(Math.sqrt(f(f(s/h)+eps)));
    for(let j=0;j<h;j++)y[i+j]=f(f(x[i+j]/denom)*w[(i+j)%w.length]);
  }
  return y;
}
test("hyperconnection merged projections, separate oracle, output mixer and all backends",()=>{
  for(const inject of [true,false]){
    const model=compileNativeTensorHyperconnection({hiddenSize:7,streams:4,rank:5,inject}),c=model.config,p=bindings(model),m=3;
    const x=values(m*c.width),xn=norm(x,c.hiddenSize,p.norm,c.epsilon);
    const down=new Float32Array(c.width*c.rank),inj=new Float32Array(c.width*c.streams);
    for(let j=0;j<c.width;j++){
      down.set(p.down.subarray(j*c.projectionWidth,j*c.projectionWidth+c.rank),j*c.rank);
      if(inject)inj.set(p.down.subarray(j*c.projectionWidth+c.rank,(j+1)*c.projectionWidth),j*c.streams);
    }
    const lo=mm(xn,down,m,c.width,c.rank).map(v=>silu(f(v*c.inverseStreams))),
      up=mm(lo,p.up,m,c.rank,c.width),gated=up.map((v,i)=>f(xn[i]*sig(v))),
      expected=new Float32Array(m*c.hiddenSize),expectedInject=inject?mm(xn,inj,m,c.width,c.streams):null;
    for(let i=0;i<m;i++)for(let j=0;j<c.hiddenSize;j++){
      let v=0;for(let s=0;s<c.streams;s++)v=f(v+gated[i*c.width+s*c.hiddenSize+j]);expected[i*c.hiddenSize+j]=f(v*c.inverseStreams);
    }
    for(const backend of tensorBackendCapabilities().supported){
      const r=runNativeTensorHyperconnection(model,x,p,{backend});
      assert.deepEqual(r.data,expected);assert.deepEqual(r.injection,expectedInject);
      if(inject){
        const block=values(m*c.hiddenSize),combined=combineNativeTensorHyperconnection(model,x,block,r.injection),
          expected=Float32Array.from(x,(v,i)=>{
            const row=Math.floor(i/c.width),stream=Math.floor(i%c.width/c.hiddenSize),j=i%c.hiddenSize;
            return f(v+f(block[row*c.hiddenSize+j]*f(2*sig(f(expectedInject[row*c.streams+stream]*c.inverseStreams)))));
          });
        assert.deepEqual(combined,expected);
      }else assert.throws(()=>combineNativeTensorHyperconnection(model,x,r.data,[]),/no injection/);
    }
  }
});
function denseConv(x,w,c,taps,dilation){
  const result=new Float32Array(x.length);
  for(let i=0;i<x.length/c;i++)for(let j=0;j<c;j++){
    let sum=0;
    for(let t=0;t<taps;t++){
      const pos=i-(taps-1-t)*dilation,p=f((pos<0?0:x[pos*c+j])*w[t*c+j]);sum=t===0?p:f(sum+p);
    }
    result[i*c+j]=sum;
  }
  return result;
}
test("dilated convolution matches full history and shares only surviving immutable rows",()=>{
  for(const channels of [1,5,17])for(const taps of [1,2,4])for(const dilation of [1,3]){
    const x=values(13*channels),w=values(taps*channels),model=compileNativeTensorCausalConv({channels,taps,dilation,weights:w});
    const a=createNativeTensorCausalConvSession(model),b=createNativeTensorCausalConvSession(model),ref=denseConv(x,w,channels,taps,dilation);
    assert.deepEqual(a.step(x).data,ref);
    const split=new Float32Array(x.length);
    for(let i=0;i<13;i++)split.set(b.step(x.subarray(i*channels,(i+1)*channels)).data,i*channels);
    assert.deepEqual(split,ref);assert.deepEqual(a.exportState().history,b.exportState().history);
  }
  const channels=8192,model=compileNativeTensorCausalConv({channels,taps:4,dilation:3,weights:values(4*channels)});
  const root=createNativeTensorCausalConvSession(model);root.step(values(10*channels));
  const checkpoint=root.fork(),before=checkpoint.exportState(),branches=Array.from({length:8},()=>root.fork());
  for(const b of branches){
    const r=b.step(values(channels));assert.equal(r.metrics.oldHistoryCopyBytes,0);assert.equal(r.metrics.newHistoryBytes,channels*4);
  }
  const report=describeNativeTensorCausalConvSessions([root,...branches]);
  assert.equal(report.logicalStateBytes,9*9*channels*4);assert.equal(report.stateBytes,17*channels*4);
  assert.deepEqual(checkpoint.exportState(),before);
  const rootBefore=root.exportState();assert.throws(()=>root.step(new Float32Array(channels).fill(NaN)),/nonfinite/);assert.deepEqual(root.exportState(),rootBefore);
  root.step(values(channels));root.restore(checkpoint);assert.deepEqual(root.exportState().history,before.history);
});
function pleModel(){
  return compileNativeTensorPLE({hiddenSize:3,streams:4,ngramSize:3,headsPerNgram:2,headWidth:2,convKernel:4,
    eosToken:29,vocabSize:30,tableRows:28,multipliers:["18446744073709551615","9223372036854775809","23703573157769"],
    headOffsets:[0,5,12,19],headVocabSizes:[5,7,7,9]});
}
function hashOracle(c,tokens){
  const ids=[];
  for(let i=0;i<tokens.length;i++){
    const ctx=[tokens[i]];let cut=false;
    for(let j=1;j<c.ngramSize;j++){const t=cut||i<j?c.eosToken:tokens[i-j];ctx.push(t);if(t===c.eosToken)cut=true;}
    for(let n=2;n<=c.ngramSize;n++){
      let v=0n;for(let j=0;j<n;j++)v^=(BigInt(ctx[j])*BigInt(c.multipliers[j]))%2n**64n;
      for(let k=0;k<c.headsPerNgram;k++){const h=(n-2)*c.headsPerNgram+k;ids.push(c.headOffsets[h]+Number(v%BigInt(c.headVocabSizes[h])));}
    }
  }
  return ids;
}
test("PLE uint64 wraparound, EOS segmentation and split token history",()=>{
  const model=pleModel(),c=model.config,tokens=[3,8,29,3,8,10,29,29,2],ref=hashOracle(c,tokens);
  const full=hashNativeTensorPLE(model,tokens),a=hashNativeTensorPLE(model,tokens.slice(0,4)),b=hashNativeTensorPLE(model,tokens.slice(4),a.tail);
  assert.deepEqual([...full.ids],ref);assert.deepEqual([...a.ids,...b.ids],ref);assert.deepEqual(b.tail,full.tail);
  assert.deepEqual([...full.ids.slice(0,8)],[...full.ids.slice(3*c.heads,5*c.heads)]);
  assert.throws(()=>hashNativeTensorPLE(model,[30]),/token IDs/);
});
test("complete PLE matches an independent dense calculation, batch and fork parity",()=>{
  const model=pleModel(),c=model.config,p=bindings(model),table=Array.from({length:c.tableRows},()=>values(c.headWidth)),tokens=[3,8,29,3,8],m=tokens.length,x=values(m*c.width);
  const ids=hashOracle(c,tokens),emb=Float32Array.from(ids.flatMap(id=>[...table[id]])),
    k=norm(mm(emb,p.key,m,c.embeddingWidth,c.width),c.hiddenSize,p.normKey,c.epsilon),
    q=norm(x,c.hiddenSize,p.normQuery,c.epsilon),v=mm(emb,p.value,m,c.embeddingWidth,c.hiddenSize),gated=new Float32Array(x.length),
    gates=new Float32Array(m*c.streams),scale=f(1/f(Math.sqrt(c.hiddenSize)));
  for(let i=0;i<m;i++)for(let s=0;s<c.streams;s++){
    const pos=i*c.width+s*c.hiddenSize;let dot=0;
    for(let j=0;j<c.hiddenSize;j++)dot=f(dot+f(k[pos+j]*q[pos+j]));
    const score=f(dot*scale),g=sig(f(Math.sign(score)*f(Math.sqrt(Math.max(f(Math.abs(score)),f(1e-6))))));gates[i*c.streams+s]=g;
    for(let j=0;j<c.hiddenSize;j++)gated[pos+j]=f(g*v[i*c.hiddenSize+j]);
  }
  const conv=denseConv(norm(gated,c.hiddenSize,p.normConv,c.epsilon),p.conv,c.width,c.convKernel,c.ngramSize),
    expected=x.map((v,i)=>f(v+f(gated[i]+silu(conv[i])))),options={embeddingIdentity:"fixture",loadRow:id=>table[id]};
  for(const backend of tensorBackendCapabilities().supported){
    const a=createNativeTensorPLESession(model),b=createNativeTensorPLESession(model),r=a.step(x,tokens,p,{...options,backend});
    assert.deepEqual(r.data,expected);assert.deepEqual(r.gates,gates);assert.deepEqual([...r.rows],ids);
    assert.equal(r.metrics.distinctEmbeddingRows,new Set(ids).size);
    const split=new Float32Array(x.length);
    for(let i=0;i<m;i++)split.set(b.step(x.subarray(i*c.width,(i+1)*c.width),[tokens[i]],p,{...options,backend}).data,i*c.width);
    assert.deepEqual(split,expected);assert.deepEqual(b.exportState().history,a.exportState().history);assert.deepEqual(b.exportState().tail,a.exportState().tail);
    const checkpoint=b.fork(),before=checkpoint.exportState(),shared=describeNativeTensorPLESessions([b,checkpoint]);
    assert.equal(shared.stateBytes,describeNativeTensorPLESessions([b]).stateBytes);
    const next=values(c.width),r1=b.step(next,[7],p,{...options,backend});
    assert.deepEqual(checkpoint.exportState(),before);
    b.restore(checkpoint);assert.deepEqual(b.step(next,[7],p,{...options,backend}).data,r1.data);
    const prior=b.exportState();
    assert.throws(()=>b.step(next,[7],p,{...options,embeddingIdentity:"other"}),/different parameters/);
    assert.throws(()=>b.step(next,[7],p,{...options,loadRow:()=>new Float32Array(1)}),/embedding row/);
    assert.deepEqual(b.exportState(),prior);
  }
});
