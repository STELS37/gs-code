#!/usr/bin/env python3
import hashlib
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_context_membership_gate.elf")


def run_elf(payload, args=()):
    return subprocess.run(
        [ELF, *args],
        input=payload,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
        timeout=5,
    )


def main():
    samples = [
        b"",
        b"abc",
        b"fn credit(balance:int,amount:int)->int requires amount>=0 ensures result>=balance = balance+amount;\n",
        b"a" * 55,
        b"a" * 56,
        b"a" * 64,
        b"a" * 1000,
        bytes(range(256)),
    ]

    pos_ok = 0
    for data in samples:
        exp_hex = hashlib.sha256(data).hexdigest()

        # --hash mode
        p1 = run_elf(data, ("--hash",))
        if p1.returncode != 0:
            print(f"FAIL hash rc={p1.returncode} len={len(data)} err={p1.stderr!r}")
            sys.exit(1)
        got1 = json.loads(p1.stdout.decode("utf-8"))
        if got1 != {"ok": True, "bytes": len(data), "sha256": exp_hex}:
            print(f"FAIL hash mismatch got={got1} exp={exp_hex}")
            sys.exit(1)

        # --pin match (lowercase)
        p2 = run_elf(data, ("--pin", exp_hex))
        if p2.returncode != 0:
            print(f"FAIL pin_match rc={p2.returncode} err={p2.stderr!r}")
            sys.exit(1)
        got2 = json.loads(p2.stdout.decode("utf-8"))
        if got2 != {"ok": True, "matched": True, "bytes": len(data), "sha256": exp_hex}:
            print(f"FAIL pin_match_json got={got2}")
            sys.exit(1)

        # --pin match (uppercase)
        p3 = run_elf(data, ("--pin", exp_hex.upper()))
        if p3.returncode != 0:
            print(f"FAIL pin_upper rc={p3.returncode}")
            sys.exit(1)

        pos_ok += 1

    # Negative fail-closed tests
    sample = b"fn debit(balance:int,amount:int)->int = balance-amount;\n"
    wrong_hex = "0" * 64
    neg_cases = [
        ("tampered_pin_mismatch", sample, ("--pin", wrong_hex), 3),
        ("short_hex", sample, ("--pin", "deadbeef"), 2),
        ("bad_hex_char", sample, ("--pin", "g" * 64), 2),
        ("unknown_flag", sample, ("--bogus",), 2),
        ("missing_pin_arg", sample, ("--pin",), 2),
    ]
    neg_ok = 0
    for name, payload, args, exp_rc in neg_cases:
        p = run_elf(payload, args)
        if p.returncode != exp_rc or p.stdout != b"":
            print(f"FAIL neg={name} rc={p.returncode} (exp={exp_rc}) out={p.stdout!r}")
            sys.exit(1)
        neg_ok += 1

    bad = [f for f in os.listdir(HERE) if f.endswith((".js", ".mjs")) or ".mcpbackup" in f]
    if bad:
        print(f"FAIL forbidden files: {bad}")
        sys.exit(1)

    print(f"POS_OK={pos_ok}/{len(samples)} NEG_OK={neg_ok}/{len(neg_cases)} FORBIDDEN_FILES=0")


if __name__ == "__main__":
    main()
