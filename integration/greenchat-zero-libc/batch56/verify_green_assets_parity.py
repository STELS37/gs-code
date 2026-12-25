#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_green_assets.elf")

def run(*args):
    p = subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip(), p.stderr.strip()

def py_mode(asset, kind):
    if asset == "GCN": return 1
    if asset == "GUSD": return 2
    if not asset.startswith("G"): return 0
    return 2 if kind == "gfiat" else 0

ok = 0
for a, k in [
    ("GCN", ""), ("GCN", "gfiat"), ("GUSD", ""), ("GUSD", "crypto"),
    ("GEUR", "gfiat"), ("GEUR", "crypto"), ("GBTC", "gfiat"),
    ("USDT", "gfiat"), ("BTC", "crypto"), ("", "gfiat"),
]:
    rc, out, _ = run("mode", a, k)
    assert rc == 0 and out == str(py_mode(a, k)), (a, k, rc, out)
    ok += 1

neg = 0
for args in [(), ("badcmd",), ("mode", "GCN")]:
    rc, _, _ = run(*args)
    assert rc == 2, (args, rc)
    neg += 1

print(f"PARITY_OK={ok} NEG_OK={neg}")
