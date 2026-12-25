#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_account_suspension.elf")

def run(*args):
    p = subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip(), p.stderr.strip()

JS_WS = set(list(range(9, 14)) + [32, 160, 5760] + list(range(8192, 8203)) + [8232, 8233, 8239, 8287, 12288, 65279])

def py_bounds(s, max_len, trunc):
    start, end = -1, 0
    for i, ch in enumerate(s):
        if ord(ch) not in JS_WS:
            if start == -1: start = i
            end = i + 1
    if start < 0 or start >= end: return 0
    tlen = end - start
    if trunc == 0:
        return -1 if tlen > max_len else start * 1048576 + end
    eff_end = start + max_len if tlen > max_len else end
    return start * 1048576 + eff_end

def py_verdict(hs, sa, hu, uv, sn):
    if hs == 0: return 0
    temp = (hu != 0) and (uv > sa)
    if temp and uv <= sn: return 0
    return 1 if temp else 2

ok = 0
for s, ml, tr in [
    ("   \t\n ", 10, 0),
    ("  spam  ", 10, 0),
    ("  spam  ", 3, 0),
    ("  spam  ", 3, 1),
    ("\u00a0\u2003ok\u3000", 5, 0),
    ("exact", 5, 0),
    ("exact", 4, 1),
    ("\ufeffx", 2, 0),
]:
    rc, out, _ = run("bounds", s, str(ml), str(tr))
    assert rc == 0 and out == str(py_bounds(s, ml, tr)), (s, ml, tr, rc, out)
    ok += 1

for hs, sa, hu, uv, sn in [
    (0, 100, 1, 200, 150),
    (1, 100, 1, 200, 150),
    (1, 100, 1, 200, 200),
    (1, 100, 1, 200, 250),
    (1, 100, 1, 100, 150),
    (1, 100, 1, 50, 150),
    (1, 100, 0, 0, 150),
]:
    rc, out, _ = run("verdict", str(hs), str(sa), str(hu), str(uv), str(sn))
    assert rc == 0 and out == str(py_verdict(hs, sa, hu, uv, sn)), (hs, sa, hu, uv, sn, rc, out)
    ok += 1

neg = 0
for args in [(), ("badcmd",), ("bounds", "x", "bad", "0"), ("verdict", "1", "2", "3", "4", "z")]:
    rc, _, _ = run(*args)
    assert rc == 2, (args, rc)
    neg += 1

print(f"PARITY_OK={ok} NEG_OK={neg}")
