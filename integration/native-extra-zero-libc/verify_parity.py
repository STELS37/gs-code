#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_difference_schedule.elf")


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
    domain_samples = [0, 1, 5, 100, 3600, 43200, 86399, 86400]
    pos_ok = 0

    for earliest in domain_samples:
        inp = struct.pack("<q", earliest)

        # Arrival check
        pa = run_elf(inp, ("--arrival",))
        if pa.returncode != 0 or len(pa.stdout) != 8:
            print(f"FAIL arrival earliest={earliest} rc={pa.returncode}")
            sys.exit(1)
        arr = struct.unpack("<q", pa.stdout)[0]
        if not (earliest <= arr <= earliest + 5):
            print(f"FAIL arrival postcondition earliest={earliest} arr={arr}")
            sys.exit(1)

        # Departure check
        pd = run_elf(inp, ("--departure",))
        if pd.returncode != 0 or len(pd.stdout) != 8:
            print(f"FAIL departure earliest={earliest} rc={pd.returncode}")
            sys.exit(1)
        dep = struct.unpack("<q", pd.stdout)[0]
        if not (arr + 5 <= dep <= earliest + 10):
            print(f"FAIL departure postcondition earliest={earliest} arr={arr} dep={dep}")
            sys.exit(1)

        # Pair check
        pp = run_elf(inp, ("--pair",))
        if pp.returncode != 0 or len(pp.stdout) != 16:
            print(f"FAIL pair earliest={earliest} rc={pp.returncode}")
            sys.exit(1)
        pa_val, pd_val = struct.unpack("<qq", pp.stdout)
        if (pa_val, pd_val) != (arr, dep):
            print(f"FAIL pair mismatch earliest={earliest} {(pa_val, pd_val)} != {(arr, dep)}")
            sys.exit(1)

        pos_ok += 1

    # Negative fail-closed domain & framing checks
    neg_cases = [
        ("neg_one", struct.pack("<q", -1), 3),
        ("over_86400", struct.pack("<q", 86401), 3),
        ("i64_min", struct.pack("<q", -(1 << 63)), 3),
        ("i64_max", struct.pack("<q", (1 << 63) - 1), 3),
        ("empty_stdin", b"", 2),
        ("short_stdin", b"\x00\x01\x02", 2),
        ("trailing_byte", struct.pack("<q", 10) + b"\x00", 2),
    ]
    neg_ok = 0
    for name, payload, expected_rc in neg_cases:
        p = run_elf(payload)
        if p.returncode != expected_rc or p.stdout != b"":
            print(f"FAIL neg={name} rc={p.returncode} (exp={expected_rc}) stdout={p.stdout!r}")
            sys.exit(1)
        neg_ok += 1

    # Unknown flag
    pu = run_elf(struct.pack("<q", 0), ("--bad",))
    if pu.returncode != 2:
        print(f"FAIL bad_flag rc={pu.returncode}")
        sys.exit(1)
    neg_ok += 1

    bad = [f for f in os.listdir(HERE) if f.endswith((".js", ".mjs")) or ".mcpbackup" in f]
    if bad:
        print(f"FAIL forbidden files: {bad}")
        sys.exit(1)

    print(f"POS_OK={pos_ok}/{len(domain_samples)} NEG_OK={neg_ok}/{len(neg_cases)+1} FORBIDDEN_FILES=0")


if __name__ == "__main__":
    main()
