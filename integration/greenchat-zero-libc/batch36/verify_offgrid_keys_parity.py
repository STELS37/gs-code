#!/usr/bin/env python3
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(DIR, "gs_greenchat_offgrid_keys.elf")


def run(*args):
    p = subprocess.run([BIN, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def py_keyid(s):
    ok = len(s) == 43 and all(
        ("A" <= c <= "Z") or ("a" <= c <= "z") or ("0" <= c <= "9") or c in "-_"
        for c in s
    )
    return (1 if ok else 0), 0


def py_b64(s):
    n = len(s)
    if n == 0 or n > 512 or n % 4 != 0:
        return 0, 1
    st = 0
    for c in s:
        is_body = ("A" <= c <= "Z") or ("a" <= c <= "z") or ("0" <= c <= "9") or c in "+/"
        if st < 0:
            break
        elif st == 0:
            st = 1 if is_body else -1
        elif st == 1:
            st = 1 if is_body else (2 if c == "=" else -1)
        elif st == 2:
            st = 3 if c == "=" else -1
        else:
            st = -1
    ok = 1 if st >= 1 else 0
    return ok, (0 if ok else 1)


def py_binding(present, uid_m, kid_m, revoked, wiped, ref_safe, created, expires, ref_exp):
    if present != 1:
        return 0, 1
    if uid_m != 1 or kid_m != 1:
        return 0, 2
    if revoked == 1 or wiped == 1:
        return 0, 3
    if ref_safe != 1 or ref_exp <= created:
        return 0, 4
    if expires > ref_exp:
        return 0, 5
    return 1, 0


def main():
    rc, out, _ = run("--selftest")
    assert rc == 0 and out == "SELFTEST_OK=8/8", f"selftest failed: {rc} {out}"

    parity = 0
    # Mode 0: keyid
    for s in [
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef0123456789-",
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef0123456789_",
        "a" * 43,
        "a" * 42,
        "a" * 44,
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef0123456789+",
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef0123456789=",
    ]:
        ok, err = py_keyid(s)
        rc, out, _ = run("keyid", s)
        assert rc == (0 if ok else 1) and out == f"{ok},{err}", f"keyid mismatch {s}: {rc} {out}"
        parity += 1

    # Mode 1: b64
    for s in [
        "QUJDRA==",
        "QUJDREV=",
        "QUJDREVF",
        "====",
        "QUJD=AAA",
        "QUJDR===",
        "QUJDRA",
        "A" * 512,
        "A" * 516,
    ]:
        ok, err = py_b64(s)
        rc, out, _ = run("b64", s)
        assert rc == (0 if ok else 1) and out == f"{ok},{err}", f"b64 mismatch len={len(s)}: {rc} {out}"
        parity += 1

    # Mode 2: binding
    for args in [
        (1, 1, 1, 0, 0, 1, 100, 200, 300),
        (0, 1, 1, 0, 0, 1, 100, 200, 300),
        (1, 0, 1, 0, 0, 1, 100, 200, 300),
        (1, 1, 0, 0, 0, 1, 100, 200, 300),
        (1, 1, 1, 1, 0, 1, 100, 200, 300),
        (1, 1, 1, 0, 1, 1, 100, 200, 300),
        (1, 1, 1, 0, 0, 0, 100, 200, 300),
        (1, 1, 1, 0, 0, 1, 300, 300, 300),
        (1, 1, 1, 0, 0, 1, 100, 301, 300),
    ]:
        ok, err = py_binding(*args)
        rc, out, _ = run("binding", *(str(x) for x in args))
        assert rc == (0 if ok else 1) and out == f"{ok},{err}", f"binding mismatch {args}: {rc} {out}"
        parity += 1

    # Negative fail-closed CLI cases
    neg = 0
    for bad_args in [
        (),
        ("unknown", "x"),
        ("binding", "1", "1"),
        ("binding", "abc", "1", "1", "0", "0", "1", "100", "200", "300"),
    ]:
        rc, out, _ = run(*bad_args)
        assert rc == 2, f"neg expected rc=2 for {bad_args}, got {rc} {out}"
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
