#!/usr/bin/env python3
"""Differential parity verifier for batch36 (verify-call-id.mjs)."""
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_call_id.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def oracle(ent: bytes) -> str:
    if len(ent) != 16:
        return "ERR"
    return "c" + ent.hex()

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr

    checked = 0
    # Exhaustive 256 byte values across 16 blocks
    for block in range(16):
        ent = bytes(block * 16 + i for i in range(16))
        res = run("--from-hex", ent.hex())
        assert res.returncode == 0 and res.stdout.strip() == oracle(ent), res.stdout
        checked += 1
    # Uppercase hex parity + edge vectors
    for ent in [b"\x00" * 16, b"\xff" * 16, bytes.fromhex("0123456789abcdeffedcba9876543210")]:
        res = run("--from-hex", ent.hex().upper())
        assert res.returncode == 0 and res.stdout.strip() == oracle(ent), res.stdout
        checked += 1
    # Invalid lengths (RangeError -> ERR)
    for bad_len in [0, 1, 15, 17, 32]:
        res = run("--from-hex", (b"\xaa" * bad_len).hex())
        assert res.returncode == 0 and res.stdout.strip() == "ERR", (bad_len, res.stdout)
        checked += 1

    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--from-hex", "abc").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
