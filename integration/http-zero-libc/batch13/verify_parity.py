#!/usr/bin/env python3
import hashlib
import os
import struct
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_gc_batch13_validators.elf")
EMPTY_ENV = {"PATH": ""}

def run(args):
    return subprocess.run([ELF] + [str(a) for a in args], env=EMPTY_ENV, capture_output=True, text=True)

def expect_eq(name, args, expected):
    r = run(args)
    if r.returncode != 0 or r.stdout.strip() != str(expected):
        print(f"FAIL {name}: rc={r.returncode} stdout={r.stdout!r} stderr={r.stderr!r} expected={expected!r}")
        sys.exit(1)

def expect_fail(name, args, rc=2):
    r = run(args)
    if r.returncode != rc:
        print(f"FAIL {name}: rc={r.returncode} expected_rc={rc} stdout={r.stdout!r} stderr={r.stderr!r}")
        sys.exit(1)

def py_leading_zeros(digest):
    lz = 0
    for b in digest:
        if b == 0:
            lz += 8
        else:
            lz += 8 - b.bit_length()
            break
    return lz

def f64_limbs(val):
    raw = struct.pack("<d", float(val))
    return list(struct.unpack("<4H", raw))

def main():
    # 1. fee-policy.gs parity
    fp_cases = [
        (["fp-class", "gcoin"], "1"),
        (["fp-class", "stable"], "2"),
        (["fp-class", "gfiat"], "2"),
        (["fp-class", "demo"], "3"),
        (["fp-class", "btc"], "4"),
        (["fp-markup", 3, 0, 5000], "0"),
        (["fp-markup", 2, 1, 5000], "0"),
        (["fp-markup", 1, 0, 1234], "5000"),
        (["fp-markup", 2, 0, 2500], "2500"),
        (["fp-total", 10000, 5000, 12000], "15000"),
        (["fp-total", 10000, 1000, 12000], "12000"),
        (["fp-split-fee", 1, 1500], "1250 250"),
        (["fp-split-fee", 2, 1000], "800 200"),
        (["fp-split-fee", 3, 1000], "1000 0"),
        (["fp-split-fee", 1, 0], "0 0"),
        (["fp-split-withdraw", 1, 1500, 5000], "1000 0 250 250"),
        (["fp-split-withdraw", 1, 1501, 5000], "1001 0 250 250"),
        (["fp-split-withdraw", 3, 1500, 5000], "0 1500 0 0"),
    ]
    for i, (args, exp) in enumerate(fp_cases):
        expect_eq(f"fp_{i}", args, exp)
    print(f"FEE_POLICY={len(fp_cases)}/{len(fp_cases)} PASS")

    # 2. message-contract.gs parity
    mc_cases = [
        (["mc-phys-kind", "note"], "text"),
        (["mc-phys-kind", "contact"], "text"),
        (["mc-phys-kind", "location"], "text"),
        (["mc-phys-kind", "audio"], "file"),
        (["mc-phys-kind", "photo"], "photo"),
        (["mc-kind-mime", "photo", "IMAGE/webp"], "0"),
        (["mc-kind-mime", "photo", "text/plain"], "1"),
        (["mc-kind-mime", "video", "audio/mp3"], "2"),
        (["mc-kind-mime", "voice", "video/mp4"], "3"),
        (["mc-kind-mime", "audio", "image/png"], "3"),
        (["mc-text-bounds", " hi ", 0, 1], str(1 * 2147483648 + 3)),
        (["mc-text-bounds", "", 1, 0], "-2"),
        (["mc-text-bounds", "x", 1, 2], "-1"),
        (["mc-text-bounds", "a" * 65, 1, 1], "-3"),
        (["mc-text-bounds", "\u00a0ok\ufeff", 2, 1], "4"),
        (["mc-pos-int", 1] + f64_limbs(1.0), "1"),
        (["mc-pos-int", 1] + f64_limbs(9007199254740991.0), "1"),
        (["mc-pos-int", 1] + f64_limbs(0.0), "0"),
        (["mc-pos-int", 1] + f64_limbs(-5.0), "0"),
        (["mc-pos-int", 1] + f64_limbs(1.5), "0"),
        (["mc-pos-int", 1] + f64_limbs(9007199254740992.0), "0"),
        (["mc-pos-int", 0] + f64_limbs(1.0), "0"),
    ]
    for i, (args, exp) in enumerate(mc_cases):
        expect_eq(f"mc_{i}", args, exp)
    print(f"MSG_CONTRACT={len(mc_cases)}/{len(mc_cases)} PASS")

    # 3. pow.gs parity (1-block and 2-block SHA-256)
    salt = "0123456789abcdef"
    pow_cases = []
    for nonce, bits in [("0", 1), ("42", 4), ("hello", 1), ("n" * 45, 1)]:  # 17+45=62 > 55 (2-block!)
        lz = py_leading_zeros(hashlib.sha256(f"{salt}:{nonce}".encode()).digest())
        pow_cases.append((["pow-verify", salt, nonce, bits], f"{1 if lz >= bits else 0} {lz}"))
    pow_cases.append((["pow-verify", "BADSALT", "1", 1], "0 -1"))
    pow_cases.append((["pow-verify", salt, "", 1], "0 -1"))
    pow_cases.append((["pow-verify", salt, "1", 0], "0 -1"))
    for i, (args, exp) in enumerate(pow_cases):
        expect_eq(f"pow_{i}", args, exp)
    print(f"POW={len(pow_cases)}/{len(pow_cases)} PASS")

    # 4. Adversarial / negative fail-closed tests
    expect_fail("no_args", [])
    expect_fail("unknown_cmd", ["nope"])
    expect_fail("bad_argc_pow", ["pow-verify", salt])
    expect_fail("bad_int_fp", ["fp-markup", "x", 0, 0])
    print("ADVERSARIAL=4/4 PASS")

    total = len(fp_cases) + len(mc_cases) + len(pow_cases) + 4
    print(f"TOTAL={total}/{total} PASS")

if __name__ == "__main__":
    main()
