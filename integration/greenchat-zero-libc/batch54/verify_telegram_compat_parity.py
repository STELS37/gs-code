#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_telegram_compat.elf")

def run(*args):
    p = subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip(), p.stderr.strip()

MAX_SAFE = 9007199254740991

def py_parse(s):
    if not (1 <= len(s) <= 16): return 0
    if s[0] not in "123456789": return 0
    if not all(c in "0123456789" for c in s): return 0
    v = int(s)
    return v if 1 <= v <= MAX_SAFE else 0

ok = 0
cases = [
    "", "0", "01", "0123", "1", "42", "1234567890",
    "9007199254740990", "9007199254740991", "9007199254740992",
    "9999999999999999", "10000000000000000",
    "+1", "-1", " 1", "1 ", "1e5", "0x10", "12a3",
]
for s in cases:
    rc, out, _ = run("parse", s)
    assert rc == 0 and out == str(py_parse(s)), (s, rc, out)
    ok += 1

neg = 0
for args in [(), ("badcmd",), ("parse", "1", "extra")]:
    rc, _, _ = run(*args)
    assert rc == 2, (args, rc)
    neg += 1

print(f"PARITY_OK={ok} NEG_OK={neg}")
