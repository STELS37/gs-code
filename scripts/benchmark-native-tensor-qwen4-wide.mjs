// Reproducible real-weight wide-stream and recurrent-prefix qualification.
// This runs only the consecutive recurrent prefix, never claims full logits.
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {nativeResources} from "../src/native-resources.mjs";
import {openNativeGGUFQwen4} from "../src/native-tensor-qwen4.mjs";
const [path,backend="auto",...flags]=process.argv.slice(2);
if(!path||flags.some(f=>f!=="--verify-all"))throw Error("Usage: <qwen4.gguf> [backend] [--verify-all]");
nativeResources.setBudget(nativeResources.budget()+128*1024*1024);
const model=openNativeGGUFQwen4(path,{capacityBytes:128*1024*1024});
const exact=(a,b,where)=>{
  assert.equal(a.length,b.length,where+" length");
  for(let i=0;i<a.length;i++)if(!Object.is(a[i],b[i]))throw Error(where+" mismatch at "+i+": "+a[i]+" != "+b[i]);
};
try{
  const d=model.describe(),c=d.wide,ids=[785,6722,315],x=model.embedTokens(ids).data;
  const ple=model.pleSession(c.ple.layers[0]),start=performance.now(),p=ple.step(x,ids,{backend}),coldMs=performance.now()-start;
  const oracle=model.pleSession(c.ple.layers[0]),ref=oracle.step(x,ids,{backend:"js"});
  exact(p.data,ref.data,"PLE");exact(p.rows,ref.rows,"PLE hashes");exact(p.gates,ref.gates,"PLE gates");
  exact(ple.exportState().history,oracle.exportState().history,"PLE history");
  const warm=model.pleSession(c.ple.layers[0]),w=warm.step(x,ids,{backend});
  exact(w.data,p.data,"warm PLE");
  const history=ple.exportState(),branch=ple.fork(),continuation=ple.step(x.subarray(0,c.width),[785],{backend}),
    alternate=branch.fork().step(x.subarray(0,c.width),[785],{backend});
  exact(continuation.data,alternate.data,"PLE branch");
  exact(branch.exportState().history,history.history,"retained PLE history");
  const prefix=model.recurrentPrefixSession(),t=performance.now(),r=prefix.step(ids,{backend}),prefixMs=performance.now()-t,
    scalar=model.recurrentPrefixSession(),scalarStart=performance.now(),s=scalar.step(ids,{backend:"js"}),scalarMs=performance.now()-scalarStart;
  exact(r.data,s.data,"prefix scalar");
  const separate=model.recurrentPrefixSession(),separateStart=performance.now(),rows=new Float32Array(r.data.length);
  for(let i=0;i<ids.length;i++)rows.set(separate.step([ids[i]],{backend}).data,i*c.width);
  const separateMs=performance.now()-separateStart;exact(r.data,rows,"prefix split");
  let matrixValues=0,historyValues=0;
  const a=prefix.exportState(),b=scalar.exportState(),z=separate.exportState();
  for(let l=0;l<a.layers.length;l++){
    const layer=a.layers[l];
    for(const other of [b.layers[l],z.layers[l]]){
      exact(layer.recurrent.matrix,other.recurrent.matrix,"state "+l);
      exact(layer.recurrent.history,other.recurrent.history,"history "+l);
      if(layer.ple){exact(layer.ple.history,other.ple.history,"PLE state "+l);exact(layer.ple.tail,other.ple.tail,"PLE tail "+l);}
    }
    matrixValues+=layer.recurrent.matrix.length;historyValues+=layer.recurrent.history.length+(layer.ple?.history.length??0);
  }
  const checkpoint=prefix.fork(),snap=checkpoint.exportState(),next=prefix.step([785],{backend});
  prefix.restore(checkpoint);exact(prefix.step([785],{backend}).data,next.data,"prefix rollback");
  exact(checkpoint.exportState().layers[0].recurrent.matrix,snap.layers[0].recurrent.matrix,"checkpoint");
  let sweep;
  if(flags.includes("--verify-all")){
    const row=x.subarray(0,c.width);let outputs=0,injections=0,mixers=0,begin=performance.now();
    for(const [layer,kind] of [...Array.from({length:d.layerCount},(_,l)=>[[l,"attn"],[l,"ffn"]]).flat(),[null,"head"]]){
      const a=model.mix(layer,kind,row,{backend}),b=model.mix(layer,kind,row,{backend:"js"});
      exact(a.data,b.data,"mixer "+layer+"/"+kind);outputs+=a.data.length;mixers++;
      if(a.injection){exact(a.injection,b.injection,"inject "+layer+"/"+kind);injections+=a.injection.length;}
    }
    sweep={mixers,outputs,injections,ms:performance.now()-begin};
  }
  console.log(JSON.stringify({scope:"Original weights; complete PLE and recurrent prefix; independent mixers, not full-model generation",
    ids,wide:c,ple:{coldMs,readBytes:p.metrics.embeddingReadBytes,warmReadBytes:w.metrics.embeddingReadBytes,
      hashRows:p.rows.length,outputValues:p.data.length,historyValues:history.history.length,allExact:true},
    prefix:{layers:r.layerCount,rows:ids.length,outputValues:r.data.length,matrixValues,historyValues,nativeMs:prefixMs,scalarMs,splitMs:separateMs,
      nativeAndScalarExact:true,splitExact:true,checkpointExact:true},
    sweep,cache:model.describe().cache},null,2));
}finally{model.close();}
