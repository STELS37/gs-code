#!/usr/bin/env python3
"""Differential parity & negative fail-closed tests for gc_evm_recent_tip_proof_gate.elf
against GreenChat server/src/core/evm_recent_tip_proof.ts exact invariants.
"""
import os
import re
import subprocess
import sys

BIN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gc_evm_recent_tip_proof_gate.elf")
MAX_SAFE = 9007199254740991
CHAIN_RE = re.compile(r"^evm:(?:eth|[0-9]{1,12})$")
HASH_RE = re.compile(r"^0x[0-9a-f]{64}$")

H1 = "0x" + "a" * 64
H2 = "0x" + "b" * 64
H_UPPER = "0x" + "A" * 64
H_SHORT = "0x" + "a" * 63
H_LONG = "0x" + "a" * 65


def ref_validate(is_tx: str, chain: str, from_b: str, next_b: str, h: str, now: str) -> int:
    if is_tx != "1":
        return 10
    if not CHAIN_RE.match(chain):
        return 11
    try:
        fb = int(from_b)
        nb = int(next_b)
        if not (from_b.isdigit() and next_b.isdigit() and 0 <= fb <= MAX_SAFE and 0 <= nb <= MAX_SAFE and nb > fb):
            return 12
    except ValueError:
        return 12
    if not HASH_RE.match(h):
        return 13
    try:
        nv = int(now)
        if not (now.isdigit() and 0 <= nv <= MAX_SAFE):
            return 14
    except ValueError:
        return 14
    return 0


def ref_guard(is_tx, chain, from_b, next_b, h, now, old_next, old_h, old_now) -> int:
    rc = ref_validate(is_tx, chain, from_b, next_b, h, now)
    if rc != 0:
        return rc
    nb, nv = int(next_b), int(now)
    on, ov = int(old_next), int(old_now)
    newer = (nb > on and nv >= ov) or (nb == on and (nv > ov or (nv == ov and h == old_h)))
    return 0 if newer else 15


def run_elf(args):
    # Strictly zero-PATH, empty environment
    res = subprocess.run([BIN] + args, env={"PATH": ""}, capture_output=True, text=True)
    return res.returncode, res.stdout.strip(), res.stderr.strip()


def main():
    validate_cases = [
        # Valid cases
        ("1", "evm:eth", "0", "1", H1, "0"),
        ("1", "evm:1", "100", "200", H1, "1700000000"),
        ("1", "evm:10", "0", str(MAX_SAFE), H2, str(MAX_SAFE)),
        ("1", "evm:43114", "1", "2", H1, "123"),
        ("1", "evm:123456789012", "5", "6", H1, "7"),
        # ERR_NO_TX
        ("0", "evm:eth", "0", "1", H1, "0"),
        ("2", "evm:eth", "0", "1", H1, "0"),
        ("true", "evm:eth", "0", "1", H1, "0"),
        ("", "evm:eth", "0", "1", H1, "0"),
        # ERR_INVALID_CHAIN
        ("1", "solana:mainnet", "0", "1", H1, "0"),
        ("1", "evm:", "0", "1", H1, "0"),
        ("1", "evm:eth1", "0", "1", H1, "0"),
        ("1", "evm:1234567890123", "0", "1", H1, "0"),
        ("1", "evm:-1", "0", "1", H1, "0"),
        ("1", "evm:ETH", "0", "1", H1, "0"),
        # ERR_INVALID_RANGE
        ("1", "evm:1", "10", "10", H1, "0"),
        ("1", "evm:1", "11", "10", H1, "0"),
        ("1", "evm:1", "-1", "10", H1, "0"),
        ("1", "evm:1", "0", str(MAX_SAFE + 1), H1, "0"),
        ("1", "evm:1", "abc", "10", H1, "0"),
        # ERR_INVALID_HASH
        ("1", "evm:1", "0", "1", H_UPPER, "0"),
        ("1", "evm:1", "0", "1", H_SHORT, "0"),
        ("1", "evm:1", "0", "1", H_LONG, "0"),
        ("1", "evm:1", "0", "1", "0x" + "g" * 64, "0"),
        ("1", "evm:1", "0", "1", "a" * 66, "0"),
        # ERR_INVALID_NOW
        ("1", "evm:1", "0", "1", H1, "-1"),
        ("1", "evm:1", "0", "1", H1, str(MAX_SAFE + 1)),
        ("1", "evm:1", "0", "1", H1, "now"),
    ]

    guard_cases = [
        # (is_tx, chain, from, next, hash, now, old_next, old_hash, old_now)
        # Strictly newer block, same or newer time -> OK
        ("1", "evm:1", "100", "200", H2, "1000", "199", H1, "1000"),
        ("1", "evm:1", "100", "200", H2, "1001", "199", H1, "1000"),
        # Newer block, OLDER time -> STALE (fail-closed)
        ("1", "evm:1", "100", "200", H2, "999", "199", H1, "1000"),
        # Same block, newer time -> OK
        ("1", "evm:1", "100", "200", H2, "1001", "200", H1, "1000"),
        # Same block, same time, SAME hash (idempotent) -> OK
        ("1", "evm:1", "100", "200", H1, "1000", "200", H1, "1000"),
        # Same block, same time, DIFFERENT hash (equivocation) -> STALE
        ("1", "evm:1", "100", "200", H2, "1000", "200", H1, "1000"),
        # Older block, newer time -> STALE
        ("1", "evm:1", "100", "199", H2, "2000", "200", H1, "1000"),
        # Same block, older time -> STALE
        ("1", "evm:1", "100", "200", H1, "999", "200", H1, "1000"),
    ]

    total = 0
    failed = 0

    for c in validate_cases:
        total += 1
        exp = ref_validate(*c)
        got, out, err = run_elf(["validate", *c])
        if got != exp or (exp == 0 and out != "OK"):
            print(f"FAIL validate {c}: exp={exp} got={got} out={out!r} err={err!r}")
            failed += 1

    for c in guard_cases:
        total += 1
        exp = ref_guard(*c)
        got, out, err = run_elf(["guard", *c])
        if got != exp or (exp == 0 and out != "OK"):
            print(f"FAIL guard {c}: exp={exp} got={got} out={out!r} err={err!r}")
            failed += 1

    # Usage / negative arg tests
    for bad_args in [[], ["unknown"], ["validate", "1"], ["guard", "1", "evm:1"]]:
        total += 1
        got, _, _ = run_elf(bad_args)
        if got != 2:
            print(f"FAIL usage {bad_args}: exp=2 got={got}")
            failed += 1

    print(f"PARITY_RESULT: {total - failed}/{total} PASS (fail={failed})")
    sys.exit(0 if failed == 0 else 1)


if __name__ == "__main__":
    main()
