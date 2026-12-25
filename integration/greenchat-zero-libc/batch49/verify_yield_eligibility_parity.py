#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_yield_eligibility.elf")

def run(*args):
    p = subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip(), p.stderr.strip()

def py_eval(inp):
    p_present = inp[0]
    ref_ok = 1 if inp[1] == 1 else 0
    p_valid = inp[2]
    c_valid = inp[3]
    mask = 0
    if inp[4] == 0: mask += 8
    if inp[5] == 1: mask += 16
    if inp[6] == 1: mask += 32
    if inp[7] == 0: mask += 64
    if inp[8] == 0: mask += 128
    elif inp[9] == 0: mask += 256
    if inp[10] == 0: mask += 512
    if inp[11] == 0: mask += 1024
    if inp[12] == 0: mask += 2048
    if inp[13] == 1 and inp[14] == 0: mask += 4096
    if inp[15] == 1 and inp[16] == 0: mask += 8192
    if inp[17] == 1 and inp[18] == 0: mask += 16384
    if p_present != 1: return (0, 1, 0)
    if p_valid != 1: return (0, 2, ref_ok)
    if c_valid != 1: return (0, 4, ref_ok)
    return (1 if mask == 0 else 0, mask, ref_ok)

cases = [
    [1,1,1,1, 1,0,0,1, 1,1,1,1, 1, 0,0, 0,0, 0,0],
    [0,1,1,1, 1,0,0,1, 1,1,1,1, 1, 0,0, 0,0, 0,0],
    [1,1,0,1, 1,0,0,1, 1,1,1,1, 1, 0,0, 0,0, 0,0],
    [1,0,1,0, 1,0,0,1, 1,1,1,1, 1, 0,0, 0,0, 0,0],
    [1,1,1,1, 0,0,0,1, 1,1,1,1, 1, 0,0, 0,0, 0,0],
    [1,1,1,1, 1,1,0,1, 1,1,1,1, 1, 0,0, 0,0, 0,0],
    [1,1,1,1, 1,0,1,1, 1,1,1,1, 1, 0,0, 0,0, 0,0],
    [1,1,1,1, 1,0,0,0, 1,1,1,1, 1, 0,0, 0,0, 0,0],
    [1,1,1,1, 1,0,0,1, 0,0,1,1, 1, 0,0, 0,0, 0,0],
    [1,1,1,1, 1,0,0,1, 1,0,1,1, 1, 0,0, 0,0, 0,0],
    [1,1,1,1, 1,0,0,1, 1,1,0,0, 0, 1,0, 1,0, 1,0],
    [1,1,1,1, 0,1,1,0, 0,0,0,0, 0, 1,0, 1,0, 1,0],
    [1,0,1,1, 1,0,0,1, 1,1,1,1, 1, 1,1, 1,1, 1,1],
]
ok = 0
for inp in cases:
    rc, out, _ = run("eval", *[str(x) for x in inp])
    exp = " ".join(str(x) for x in py_eval(inp))
    assert rc == 0 and out == exp, (inp, rc, out, exp)
    ok += 1

neg = 0
for args in [(), ("eval", "1"), ("badcmd",), ("eval", *(["abc"] + ["0"]*18))]:
    rc, _, _ = run(*args)
    assert rc == 2, (args, rc)
    neg += 1

print(f"PARITY_OK={ok} NEG_OK={neg}")
