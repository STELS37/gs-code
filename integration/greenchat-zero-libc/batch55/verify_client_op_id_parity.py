#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_client_op_id.elf")

def run(*args):
    p = subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip(), p.stderr.strip()

JS_WS = set(list(range(9, 14)) + [32, 160, 5760] + list(range(8192, 8203)) + [8232, 8233, 8239, 8287, 12288, 65279])

def py_validate(raw, mn, mx):
    if mn < 1 or mx < mn: return 1
    n = len(raw)
    if n < mn or n > mx: return 2
    if ord(raw[0]) in JS_WS or ord(raw[-1]) in JS_WS: return 2
    return 0

ok = 0
for raw, mn, mx in [
    ("abc", 0, 10),
    ("abc", 5, 3),
    ("", 1, 10),
    ("ab", 3, 10),
    ("abcdefghijk", 3, 10),
    (" abc", 1, 10),
    ("abc\t", 1, 10),
    ("\u00a0abc", 1, 10),
    ("abc\u3000", 1, 10),
    ("a b", 1, 10),
    ("op_123", 1, 64),
]:
    rc, out, _ = run("validate", raw, str(mn), str(mx))
    assert rc == 0 and out == str(py_validate(raw, mn, mx)), (raw, mn, mx, rc, out)
    ok += 1

neg = 0
for args in [(), ("badcmd",), ("validate", "op", "x", "10"), ("validate", "op", "1", "y")]:
    rc, _, _ = run(*args)
    assert rc == 2, (args, rc)
    neg += 1

print(f"PARITY_OK={ok} NEG_OK={neg}")
