#!/usr/bin/env python3
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(DIR, "gs_greenchat_external_market_quote_policy.elf")


def run(*args):
    p = subprocess.run([BIN, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def py_policy(risk, fee, slip, max_spr, max_age):
    if risk < 0 or risk > 5000 or fee < 0 or fee > 5000 or slip < 0 or slip > 5000:
        return 1
    if max_spr < 1 or max_spr > 5000:
        return 2
    if max_age < 1 or max_age > 3600:
        return 3
    prot = risk + fee + slip
    if prot <= 0 or prot >= 10000:
        return 4
    return 0


def py_book(max_spr, max_age, now, obs, bid, ask):
    if now < 0 or obs < 0:
        return 5
    if obs > now:
        return 6
    if now - obs > max_age:
        return 7
    if bid <= 0 or ask <= 0:
        return 8
    if bid > ask:
        return 9
    if ask > 2_000_000_000:
        return 10
    width = ask - bid
    mid = ((ask + bid) & 0xFFFFFFFF) >> 1
    if mid <= 0 or width * 10000 > max_spr * mid:
        return 10
    return 0


def main():
    rc, out, _ = run("--selftest")
    assert rc == 0 and out == "SELFTEST_OK=5/5", f"selftest failed: {rc} {out}"

    parity = 0
    for args in [
        (50, 10, 5, 100, 60),
        (-1, 10, 5, 100, 60),
        (50, 10, 5, 0, 60),
        (50, 10, 5, 100, 3601),
        (0, 0, 0, 100, 60),
        (5000, 5000, 0, 100, 60),
    ]:
        exp = py_policy(*args)
        rc, out, _ = run("policy", *(str(x) for x in args))
        assert rc == (0 if exp == 0 else 1) and out == str(exp), f"policy mismatch {args}: {rc} {out} vs {exp}"
        parity += 1

    for args in [
        (100, 60, 1000, 990, 1_000_000, 1_005_000),
        (100, 60, -1, 990, 1_000_000, 1_005_000),
        (100, 60, 1000, 1001, 1_000_000, 1_005_000),
        (100, 60, 1000, 900, 1_000_000, 1_005_000),
        (100, 60, 1000, 990, 0, 1_005_000),
        (100, 60, 1000, 990, 1_005_000, 1_000_000),
        (100, 60, 1000, 990, 1_000_000, 2_000_000_001),
        (100, 60, 1000, 990, 1_000_000, 1_100_000),
    ]:
        exp = py_book(*args)
        rc, out, _ = run("book", *(str(x) for x in args))
        assert rc == (0 if exp == 0 else 1) and out == str(exp), f"book mismatch {args}: {rc} {out} vs {exp}"
        parity += 1

    neg = 0
    for bad in [(), ("policy", "1"), ("book", "1", "2"), ("policy", "x", "1", "1", "1", "1")]:
        rc, _, _ = run(*bad)
        assert rc == 2, f"expected rc=2 for {bad}, got {rc}"
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
