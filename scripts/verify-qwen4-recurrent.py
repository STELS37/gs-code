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
V, C, M = H*d, 2*G*d+H*d, args.rows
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
assert c["variant"] == "gdn-contiguous-v1"
mixed = project(x,w("attn_qkv_gate.weight"))
ba = project(x,w("ssm_beta_alpha.weight"))
# Official qwen4exp layout (llama.cpp b13001): [Q all | K all | V all | Z all].
qkv, z = mixed[:,:C], mixed[:,C:]
conv = w("ssm_conv1d.weight").reshape(C,K).T
dt, a, norm = [w(name).reshape(-1) for name in ("ssm_dt.bias","ssm_a","ssm_norm.weight")]
hist = np.zeros((K-1,C),np.float32)
S, ys = np.zeros((H,d,d),np.float32), np.zeros((M,H,d),np.float32)
eps, scale = f(c["epsilon"]), f(1/f(math.sqrt(d)))
def sigmoid(v):
    return f(1/f(1+f(math.exp(-float(v)))))
def silu(v):
    return f(v/f(1+f(math.exp(-float(v)))))
def l2(row):
    total = f(0)
    for v in row:
        total = f(total+f(v*v))
    denom = f(math.sqrt(f(f(total/d)+f(eps/d))))
    return (row/denom)*scale
for i in range(M):
    act = np.zeros(C,np.float32)
    for tap in range(K-1):
        act = act + hist[tap]*conv[tap]
    act = act + qkv[i]*conv[K-1]
    act = np.array([silu(v) for v in act],np.float32)
    if K > 1:
        hist = np.concatenate([hist[1:],qkv[i:i+1]],axis=0)
    for j in range(H):
        g = j % G
        q = l2(act[g*d:(g+1)*d])
        k = l2(act[G*d+g*d:G*d+(g+1)*d])
        v = act[2*G*d+j*d:2*G*d+(j+1)*d]
        beta, alpha = sigmoid(ba[i,j]), f(ba[i,H+j]+dt[j])
        soft = alpha if alpha > 20 else f(math.log1p(f(math.exp(float(alpha)))))
        decay = f(math.exp(float(f(soft*a[j]))))
        decayed = S[j]*decay
        retrieved = np.zeros(d,np.float32)
        for col in range(d):
            retrieved = retrieved+decayed[col]*k[col]
        delta = (v-retrieved)*beta
        S[j] = decayed+k[:,None]*delta[None,:]
        y = np.zeros(d,np.float32)
        for col in range(d):
            y = y+S[j,col]*q[col]
        ys[i,j] = y*scale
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
print(json.dumps({"independent":"GGUFReader/NumPy ordered GDN, contiguous Qwen4 layout",
                  "layer":args.layer,"rows":args.rows,"results":summary},indent=2))
assert all(x["bitMismatches"]==0 for x in summary.values())
