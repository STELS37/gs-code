#!/usr/bin/env python3
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(DIR, "gs_greenchat_notify_render.elf")


def run(*args):
    p = subprocess.run([BIN, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def py_norm(c):
    return c if c in (1, 2, 3) else 1


def py_stored(c):
    if c == 4:
        return 1
    return c if c in (1, 2, 3) else 3


def py_render(mode_code, hidden_in, kind, has_t_in, has_b_in, has_cid_in):
    hidden = 1 if hidden_in == 1 else 0
    has_t = 1 if has_t_in == 1 else 0
    has_b = 1 if has_b_in == 1 else 0
    has_cid = 1 if has_cid_in == 1 else 0
    eff = 3 if hidden == 1 else py_norm(mode_code)
    is_call = 1 if kind == 1 else 0
    use_t = 1 if (eff != 3 and has_t == 1) else 0
    use_b = 1 if (eff == 1 and has_b == 1) else 0
    gbody = kind if 1 <= kind <= 4 else 0
    has_tag = 1 if (is_call == 0 and has_cid == 1) else 0
    return f"{eff},{use_t},{use_b},{gbody},{is_call},{has_tag},0"


def main():
    rc, out, _ = run("--selftest")
    assert rc == 0 and out == "SELFTEST_OK=5/5", f"selftest failed: {rc} {out}"

    parity = 0
    for c in [0, 1, 2, 3, 4, 9]:
        rc, out, _ = run("norm", str(c))
        assert rc == 0 and out == str(py_norm(c))
        parity += 1
        rc, out, _ = run("stored", str(c))
        assert rc == 0 and out == str(py_stored(c))
        parity += 1

    for args in [
        (1, 0, 0, 1, 1, 1),
        (2, 0, 2, 1, 1, 1),
        (3, 0, 3, 1, 1, 0),
        (1, 1, 1, 1, 1, 1),
        (1, 0, 1, 1, 1, 1),
        (0, 0, 4, 1, 0, 1),
    ]:
        exp = py_render(*args)
        rc, out, _ = run("render", *(str(x) for x in args))
        assert rc == 0 and out == exp, f"render mismatch {args}: {rc} {out} vs {exp}"
        parity += 1

    neg = 0
    for bad in [(), ("norm",), ("stored", "abc"), ("render", "1", "0")]:
        rc, _, _ = run(*bad)
        assert rc == 2, f"expected rc=2 for {bad}, got {rc}"
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
