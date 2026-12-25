#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_ledger_bounds.elf")

def run(*args):
    p = subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip(), p.stderr.strip()

I64_MAX = 9223372036854775807
JS_SAFE = 9007199254740991

ok = 0
for s, exp in [
    ("-100", 0), ("-1", 0), ("0", 0), ("1", 1), ("42", 1),
    (str(I64_MAX), 1), (str(I64_MAX + 1), 0), ("bad", 0),
]:
    rc, out, _ = run("money", s)
    assert rc == 0 and out == str(exp), ("money", s, rc, out, exp)
    ok += 1

for s, exp in [
    ("-1", 0), ("0", 0), ("1", 1), ("12345", 1),
    (str(JS_SAFE), 1), (str(JS_SAFE + 1), 0), (str(I64_MAX), 0), ("bad", 0),
]:
    rc, out, _ = run("rowid", s)
    assert rc == 0 and out == str(exp), ("rowid", s, rc, out, exp)
    ok += 1

neg = 0
for args in [(), ("badcmd",), ("money",)]:
    rc, _, _ = run(*args)
    assert rc == 2, (args, rc)
    neg += 1

print(f"PARITY_OK={ok} NEG_OK={neg}")
