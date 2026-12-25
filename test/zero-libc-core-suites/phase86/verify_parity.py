#!/usr/bin/env python3
import os, subprocess, sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_parser_graph_core_harness.elf")

def run(*args):
    p = subprocess.run(["env", "-i", "PATH=", ELF, *args], capture_output=True, text=True)
    return p.returncode, p.stdout.strip()

checks = 0
passed = 0

rc, out = run("--selftest")
checks += 1
if rc == 0 and out == "SELFTEST_PASS 8/8":
    passed += 1
else:
    print(f"FAIL selftest: rc={rc} got={out!r}")

for terms in [1, 2, 10, 4096]:
    nodes = 2 * terms - 1
    ws = 23 + 20 * nodes
    fb = 4 * (15 + 7 * nodes + 8 + 5 * nodes)
    exp = f"nodes={nodes} workspace={ws} frontend_bytes={fb}"
    rc, out = run("chain", str(terms))
    checks += 1
    if rc == 0 and out == exp:
        passed += 1
    else:
        print(f"FAIL chain {terms}: rc={rc} got={out!r} exp={exp!r}")

for toks, cap, exp_rc, exp_out in [
    (0, 15, 0, "need=15 ok=1 status=1"),
    (3, 8, 2, "need=36 ok=0 status=3"),
    (10, 85, 0, "need=85 ok=1 status=1"),
    (10, 84, 2, "need=85 ok=0 status=3"),
]:
    rc, out = run("tokcap", str(toks), str(cap))
    checks += 1
    if rc == exp_rc and out == exp_out:
        passed += 1
    else:
        print(f"FAIL tokcap {toks} {cap}: rc={rc} got={out!r} exp={exp_rc}/{exp_out!r}")

for expr, exp_rc, exp_out in [
    ("x+1", 0, "ok=1 depth=0 empty_group=0"),
    ("(((x)))", 0, "ok=1 depth=3 empty_group=0"),
    ("(" * 300 + "x" + ")" * 300, 0, "ok=1 depth=300 empty_group=0"),
    ("(x", 2, "ok=0 depth=1 empty_group=0"),
    ("x)", 2, "ok=0 depth=0 empty_group=0"),
    ("()", 2, "ok=0 depth=1 empty_group=1"),
    ("", 2, "ok=0 depth=0 empty_group=0"),
]:
    rc, out = run("parens", expr)
    checks += 1
    if rc == exp_rc and out == exp_out:
        passed += 1
    else:
        print(f"FAIL parens {len(expr)}: rc={rc} got={out!r} exp={exp_rc}/{exp_out!r}")

for bad in [("bad",), ("chain", "0")]:
    rc, _ = run(*bad)
    checks += 1
    if rc == 2:
        passed += 1
    else:
        print(f"FAIL bad {bad}: rc={rc}")

print(f"PARITY_RESULT={passed}/{checks}")
sys.exit(0 if passed == checks else 1)
