#!/usr/bin/env python3
"""Independent original-weight check of the GS scalar-compatible DeltaNet.
Requires NumPy and a local GGUF reader, not an inference service."""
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
parser.add_argument("model", help="GGUF or one of its conventional split files")
parser.add_argument("--layer", type=int, default=0)
parser.add_argument("--rows", type=int, default=3)
args = parser.parse_args()
# Preserve split filenames: Hugging Face snapshots commonly use symlinks.
path = pathlib.Path(args.model).absolute()
match = re.search(r"-(\d{5})-of-(\d{5})\.gguf$", str(path))
files = [str(path)]
if match:
    files = sorted(glob.glob(str(path)[:match.start()] + "-*-of-" + match[2] + ".gguf"))
    assert len(files) == int(match[2])
readers = [GGUFReader(p) for p in files]
lookup = {t.name: t for r in readers for t in r.tensors}
root = pathlib.Path(__file__).resolve().parent.parent
script = """import {openNativeGGUFQwen4} from './src/native-tensor-qwen4.mjs';
const [path,layer,rows]=process.argv.slice(1),model=openNativeGGUFQwen4(path);
try{
 const config=model.describe().recurrent.config,h=config.hiddenSize;
 const x=Float32Array.from({length:Number(rows)*h},(_,i)=>Math.fround(Math.sin((i%h)*.03+Math.floor(i/h)*.11)*.3));
 const s=model.recurrentSession(Number(layer)),r=s.step(x),state=s.exportState();
 const b=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
 console.log(JSON.stringify({config,x:b(x),out:b(r.data),matrix:b(state.matrix),history:b(state.history)}));
}finally{model.close()}"""
got = json.loads(subprocess.check_output(
    ["node", "--input-type=module", "-e", script, str(path), str(args.layer), str(args.rows)], cwd=root, text=True))
def read(key):
    return np.frombuffer(base64.b64decode(got[key]), dtype="<f4")
f = np.float32
c = got["config"]
h, G, H, d, K = [c[k] for k in ("hiddenSize", "keyHeads", "valueHeads", "headWidth", "convKernel")]
V, C, R, M = H*d, 2*G*d+H*d, H//G, args.rows
x = read("x").reshape(M,h)
def w(name):
    tensor = lookup[f"blk.{args.layer}.{name}"]
    return dequantize(tensor.data,tensor.tensor_type).astype(np.float32,copy=False)
def project(inp, weights):
    rows = weights.reshape(-1,inp.shape[-1])
    out = np.zeros((inp.shape[0],len(rows)),np.float32)
    for t in range(inp.shape[-1]):
        out = out + inp[:,t,None]*rows[:,t][None,:]
    return out
mixed = project(x,w("attn_qkv_gate.weight")).reshape(M,G,2*d+2*R*d)
ba = project(x,w("ssm_beta_alpha.weight")).reshape(M,G,2*R)
qkv = np.concatenate([mixed[:,:,:d].reshape(M,-1),mixed[:,:,d:2*d].reshape(M,-1),
                      mixed[:,:,2*d:2*d+R*d].reshape(M,-1)],axis=1)
z = mixed[:,:,2*d+R*d:].reshape(M,V)
conv = w("ssm_conv1d.weight").reshape(C,K).T
dt, a, norm = [w(name).reshape(-1) for name in ("ssm_dt.bias","ssm_a","ssm_norm.weight")]
hist = np.zeros((K-1,C),np.float32)
S, ys = np.zeros((H,d,d),np.float32), np.zeros((M,H,d),np.float32)
eps, scale = f(c["epsilon"]), f(1/f(math.sqrt(d)))
def sigmoid(v):
    return f(1/f(1+f(math.exp(-float(v)))))
def silu(v):
    return f(v/f(1+f(math.exp(-float(v)))))
def first_norm(row):
    total = sum(float(f(v*v)) for v in row)
    return row*f(1/max(f(math.sqrt(f(total))),eps))
def second_norm(row):
    total = f(0)
    for v in row:
        total = f(total+f(v*v))
    return f(1/f(math.sqrt(f(total+f(1e-12)))))
for i in range(M):
    act = np.zeros(C,np.float32)
    for tap in range(K-1):
        act = act + hist[tap]*conv[tap]
    act = act + qkv[i]*conv[K-1]
    act = np.array([silu(v) for v in act],np.float32)
    if K > 1:
        hist = np.concatenate([hist[1:],qkv[i:i+1]],axis=0)
    for g in range(G):
        q = first_norm(act[g*d:(g+1)*d])
        k = first_norm(act[G*d+g*d:G*d+(g+1)*d])
        qi, ki = second_norm(q), second_norm(k)
        score = f(0)
        for col in range(d):
            score = f(score+f(f(k[col]*ki)*f(f(q[col]*qi)*scale)))
        for r in range(R):
            j = g*R+r
            v = act[2*G*d+j*d:2*G*d+(j+1)*d]
            beta, alpha = sigmoid(ba[i,g,r]), f(ba[i,g,R+r]+dt[j])
            soft = alpha if alpha > 20 else f(math.log(f(1+f(math.exp(float(alpha))))))
            decay = f(math.exp(min(float(f(soft*a[j])),50)))
            vk, vq = np.zeros(d,np.float32), np.zeros(d,np.float32)
            for col in range(d):
                vk = vk + S[j,col]*k[col]
                vq = vq + S[j,col]*q[col]
            update = v*beta-((vk*beta)*decay)*ki
            ys[i,j] = ((vq*decay)*qi)*scale+update*score
            for col in range(d):
                S[j,col] = np.clip(decay*S[j,col]+update*f(k[col]*ki),-1e6,1e6)
gated = np.empty_like(ys)
for i in range(M):
    for j in range(H):
        row, total = ys[i,j], f(0)
        for v in row:
            total = f(total+f(v*v))
        denom = f(math.sqrt(f(f(total/d)+eps)))
        gated[i,j] = (row/denom)*norm*np.array([sigmoid(v) for v in z[i,j*d:(j+1)*d]],np.float32)
out = project(gated.reshape(M,V),w("ssm_out.weight"))
summary = {}
for name, expected in [("out",out),("matrix",S),("history",hist)]:
    expected, actual = expected.reshape(-1), read(name)
    diff = int(np.count_nonzero(expected.view(np.uint32)!=actual.view(np.uint32)))
    summary[name] = {"values":len(actual), "bitMismatches":diff,
                     "maxAbs":float(np.max(np.abs(expected-actual))) if len(actual) else 0}
print(json.dumps({"independent":"GGUFReader/NumPy ordered scalar-compatible recurrence",
                  "layer":args.layer,"rows":args.rows,"results":summary},indent=2))
assert all(x["bitMismatches"]==0 for x in summary.values())
