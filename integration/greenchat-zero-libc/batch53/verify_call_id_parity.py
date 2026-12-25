#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_call_id.elf")

def run(*args):
    p = subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip(), p.stderr.strip()

ok = 0
cases = [
    [0]*16,
    [255]*16,
    list(range(16)),
    [0xde,0xad,0xbe,0xef,0x01,0x23,0x45,0x67,0x89,0xab,0xcd,0xef,0x10,0x20,0x30,0x40],
]
for ent in cases:
    rc, out, _ = run("encode", *[str(x) for x in ent])
    exp = "c" + bytes(ent).hex()
    assert rc == 0 and out == exp, (ent, rc, out, exp)
    ok += 1

neg = 0
for args in [(), ("encode", "0"), ("badcmd",), ("encode", *(["256"] + ["0"]*15))]:
    rc, _, _ = run(*args)
    assert rc == 2, (args, rc)
    neg += 1

print(f"PARITY_OK={ok} NEG_OK={neg}")
