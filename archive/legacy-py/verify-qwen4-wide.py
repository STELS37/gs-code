#!/usr/bin/env python3
"""Independent source-layout wide residual and PLE verification.
Run with NumPy and the existing local GGUF reader on the pinned model."""
import argparse
import base64
import glob
import json
import math
import pathlib
import re
import subprocess
import numpy as np
from gguf import GGUFReader
from gguf.quants import dequantize

parser = argparse.ArgumentParser()
parser.add_argument("model")
args = parser.parse_args()
path = pathlib.Path(args.model).absolute()
match = re.search(r"-(\d{5})-of-(\d{5})\.gguf$", str(path))
files = [str(path)] if not match else sorted(glob.glob(str(path)[:match.start()]+"-*-of-"+match[2]+".gguf"))
if match:
    assert len(files) == int(match[2])
readers = [GGUFReader(p) for p in files]
lookup = {t.name:t for r in readers for t in r.tensors}
root = pathlib.Path(__file__).resolve().parent.parent
script = """import {openNativeGGUFQwen4} from './src/native-tensor-qwen4.mjs';
const model=openNativeGGUFQwen4(process.argv[1],{capacityBytes:128*1024*1024});
const b=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
try{
 const config=model.describe().wide,c=config.ple.config,ids=[785,6722,c.eosToken,785,6722];
 const x=model.embedTokens(ids).data,ple=model.pleSession(config.ple.layers[0]),p=ple.step(x,ids),
   a=model.mix(0,'attn',x),head=model.mix(null,'head',x);
 const combined=model.combine(x,a.data,a.injection);
 console.log(JSON.stringify({config,ids,x:b(x),ple:b(p.data),rows:[...p.rows],gates:b(p.gates),history:b(ple.exportState().history),
   mixer:b(a.data),inject:b(a.injection),head:b(head.data),combined:b(combined)}));
}finally{model.close()}"""
got = json.loads(subprocess.check_output(["node","--input-type=module","-e",script,str(path)],cwd=root,text=True))
c = got["config"]
p = c["ple"]["config"]
ids = got["ids"]
m,h,S,R = len(ids),c["hiddenSize"],c["streams"],c["rank"]
W = h*S
f = np.float32
eps = f(p["epsilon"])
def read(k):
    return np.frombuffer(base64.b64decode(got[k]),dtype="<f4")
def w(name):
    t=lookup[name]
    return dequantize(t.data,t.tensor_type).astype(np.float32,copy=False)
def row(name,index):
    t=lookup[name]
    return dequantize(t.data[index],t.tensor_type).astype(np.float32,copy=False).reshape(-1)
def project(x,weights):
    cols=weights.reshape(-1,x.shape[-1])
    result=np.zeros((x.shape[0],len(cols)),np.float32)
    for j in range(x.shape[-1]):
        result=result+x[:,j,None]*cols[:,j][None,:]
    return result
def norm(x,weights):
    y=x.reshape(m,S,h)
    sq=np.zeros((m,S),np.float32)
    for j in range(h):
        sq=sq+y[:,:,j]*y[:,:,j]
    den=np.sqrt(sq/f(h)+eps,dtype=np.float32)
    return ((y/den[:,:,None])*weights.reshape(1,S,h)).reshape(m,W)
def sigmoid(x):
    return np.array([f(1/f(1+f(math.exp(-float(v))))) for v in x.flat],np.float32).reshape(x.shape)
def silu(x):
    return np.array([f(v/f(1+f(math.exp(-float(v))))) for v in x.flat],np.float32).reshape(x.shape)
x=np.repeat(np.stack([row("token_embd.weight",t) for t in ids])[:,None,:],S,axis=1).reshape(m,W)
results={}
def compare(name,expected):
    actual=read(name)
    expected=expected.reshape(-1)
    mismatch=int(np.count_nonzero(expected.view(np.uint32)!=actual.view(np.uint32)))
    results[name]={"values":len(actual),"bitMismatches":mismatch,"maxAbs":float(np.max(np.abs(expected-actual)))}
    assert mismatch==0,(name,results[name])
compare("x",x)
# Check the merged on-disk projection by independently executing its two
# semantic projections, not by reusing the GS implementation.
def mixer(prefix,inject):
    xn=norm(x,w(prefix+"_norm.weight"))
    down=w(prefix+("_down_inject.weight" if inject else "_down.weight")).reshape(-1,W)
    low=silu(project(xn,down[:R])*f(1/S))
    gate=sigmoid(project(low,w(prefix+"_up.weight")))
    g=(xn*gate).reshape(m,S,h)
    out=np.zeros((m,h),np.float32)
    for s in range(S):
        out=out+g[:,s,:]
    return out*f(1/S),project(xn,down[R:]) if inject else None
mixed,inj=mixer("blk.0.hc_attn",True)
compare("mixer",mixed)
compare("inject",inj)
combine=x.reshape(m,S,h)+mixed[:,None,:]*(f(2)*sigmoid(inj*f(1/S)))[:,:,None]
compare("combined",combine)
compare("head",mixer("output_hc",False)[0])
# Independent unsigned 64-bit hashing over full token history, including EOS.
rows=[]
for i,token in enumerate(ids):
    ctx=[token]
    cut=False
    for j in range(1,p["ngramSize"]):
        t=p["eosToken"] if cut or i<j else ids[i-j]
        ctx.append(t)
        cut=cut or t==p["eosToken"]
    for n in range(2,p["ngramSize"]+1):
        val=0
        for j in range(n):
            val^=(ctx[j]*int(p["multipliers"][j]))&((1<<64)-1)
        for g in range(p["headsPerNgram"]):
            k=(n-2)*p["headsPerNgram"]+g
            rows.append(p["headOffsets"][k]+val%p["headVocabSizes"][k])
assert rows==got["rows"]
prefix="blk."+str(c["ple"]["layers"][0])+".ple_"
emb=np.stack([row("per_layer_token_embd.weight",i) for i in rows]).reshape(m,-1)
k=norm(project(emb,w(prefix+"key.weight")),w(prefix+"norm_key.weight")).reshape(m,S,h)
q=norm(x,w(prefix+"norm_query.weight")).reshape(m,S,h)
v=project(emb,w(prefix+"value.weight"))
dot=np.zeros((m,S),np.float32)
for j in range(h):
    dot=dot+k[:,:,j]*q[:,:,j]
score=dot*f(1/f(math.sqrt(h)))
gates=sigmoid(np.sign(score)*np.sqrt(np.maximum(np.abs(score),f(1e-6)),dtype=np.float32))
compare("gates",gates)
gated=(v[:,None,:]*gates[:,:,None]).reshape(m,W)
xt=norm(gated,w(prefix+"norm_conv.weight"))
convweights=w(prefix+"conv1d.weight").reshape(W,p["convKernel"]).T
conv=np.zeros_like(xt)
zero=np.zeros(W,np.float32)
for i in range(m):
    for j in range(p["convKernel"]):
        at=i-(p["convKernel"]-1-j)*p["ngramSize"]
        term=(zero if at<0 else xt[at])*convweights[j]
        conv[i]=term if j==0 else conv[i]+term
compare("ple",x+(gated+silu(conv)))
history=np.concatenate([np.zeros((p["historyRows"],W),np.float32),xt])[-p["historyRows"]:]
compare("history",history)
print(json.dumps({"scope":"Independent GGUFReader/NumPy exact GS numerical policy on original Qwen4 parameters",
                  "tokens":ids,"hashRows":len(rows),"results":results},indent=2))
