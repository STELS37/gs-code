#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_sticker_cutout.elf")

def run(*args):
    p = subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip(), p.stderr.strip()

def py_blend(alpha, m):
    a = alpha if 0 <= alpha <= 255 else 0
    mv = m if 0 <= m <= 255 else 0
    return (a * mv * 2 + 255) // 510

ok = 0
blend_cases = [
    (0, 0), (0, 255), (255, 0), (255, 255),
    (128, 128), (127, 127), (200, 100), (1, 127),
    (1, 128), (255, 1), (254, 128), (-1, 200), (200, 256),
]
for a, m in blend_cases:
    rc, out, _ = run("blend", str(a), str(m))
    assert rc == 0 and out == str(py_blend(a, m)), (a, m, rc, out)
    ok += 1

stats_cases = [
    [(255, 255), (200, 100), (0, 255)],
    [(100, 0), (50, 255), (33, 0)],
    [(255, 255)],
    [(0, 0), (0, 128)],
]
for pairs in stats_cases:
    args = ["stats"]
    vis = 0
    chg = 0
    for a, m in pairs:
        args += [str(a), str(m)]
        nxt = py_blend(a, m)
        if a > 0: vis += 1
        if a - nxt > 32: chg += 1
    rc, out, _ = run(*args)
    exp = str(vis * 1073741824 + chg)
    assert rc == 0 and out == exp, (pairs, rc, out, exp)
    ok += 1

neg = 0
for args in [(), ("blend", "10"), ("stats", "10"), ("blend", "x", "1")]:
    rc, _, _ = run(*args)
    assert rc == 2, (args, rc)
    neg += 1

print(f"PARITY_OK={ok} NEG_OK={neg}")
