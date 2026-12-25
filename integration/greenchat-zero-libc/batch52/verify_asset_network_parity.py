#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_asset_network.elf")

def run(*args):
    p = subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip(), p.stderr.strip()

JS_WS = set(list(range(9, 14)) + [32, 160, 5760] + list(range(8192, 8203)) + [8232, 8233, 8239, 8287, 12288, 65279])

def py_has_non_ws(s):
    return any(ord(c) not in JS_WS for c in s)

def py_legacy(asset, chain, hl):
    if asset == "GUSD": return 0
    return 1 if (hl != 0 and py_has_non_ws(chain)) else 0

def py_gusd(asset, chain, hl):
    return 1 if (asset == "GUSD" and py_legacy(asset, chain, hl) == 0) else 0

ok = 0
cases = [
    ("GUSD", "eth", 1),
    ("GUSD", "", 0),
    ("USDT", "tron", 1),
    ("USDT", "  \t\u00a0\u3000", 1),
    ("USDT", "\u2003eth", 1),
    ("USDT", "tron", 0),
    ("USDC", "base", 1),
]
for a, c, hl in cases:
    rc, out, _ = run("legacy", a, c, str(hl))
    assert rc == 0 and out == str(py_legacy(a, c, hl)), (a, c, hl, rc, out)
    ok += 1
    rc, out, _ = run("gusd", a, c, str(hl))
    assert rc == 0 and out == str(py_gusd(a, c, hl)), (a, c, hl, rc, out)
    ok += 1

neg = 0
for args in [(), ("badcmd",), ("legacy", "USDT", "tron", "x"), ("gusd", "GUSD", "", "bad")]:
    rc, _, _ = run(*args)
    assert rc == 2, (args, rc)
    neg += 1

print(f"PARITY_OK={ok} NEG_OK={neg}")
