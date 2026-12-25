#!/usr/bin/env python3
import json
import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_ascii_lower_gate.elf")

SAMPLES = [-(1 << 63), -1] + list(range(256)) + [65279, 1114111, (1 << 63) - 1]


def run_elf(args, data=b""):
    return subprocess.run(
        [ELF] + args,
        input=data,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
    )


def ref_ascii_lower(x):
    return x + 32 if 65 <= x <= 90 else x


def main():
    # 1. Selftest / JSON
    st_ok = 0
    for flags in [["--selftest"], ["--json"]]:
        r = run_elf(flags)
        assert r.returncode == 0, f"flags={flags} rc={r.returncode}"
        d = json.loads(r.stdout.decode("utf-8"))
        assert d == {"ok": True, "samples": 261, "upper_converted": 26, "idempotent": 261}, d
        st_ok += 1

    # 2. Batch exact parity across all 261 samples in one invocation
    wire_in = b"".join(struct.pack("<q", x) for x in SAMPLES)
    wire_exp = b"".join(struct.pack("<q", ref_ascii_lower(x)) for x in SAMPLES)
    r = run_elf(["--batch"], wire_in)
    assert r.returncode == 0 and r.stderr == b""
    assert r.stdout == wire_exp

    # 3. Single-value wire parity on key boundaries (default and --wire)
    wire_ok = 0
    for x in [-(1 << 63), -1, 0, 64, 65, 90, 91, 97, 122, 65279, 1114111, (1 << 63) - 1]:
        inp = struct.pack("<q", x)
        exp = struct.pack("<q", ref_ascii_lower(x))
        for fl in [[], ["--wire"]]:
            r = run_elf(fl, inp)
            assert r.returncode == 0 and r.stdout == exp and r.stderr == b""
            wire_ok += 1

    # 4. Negative fail-closed tests (exit 2)
    neg_ok = 0
    for args, inp in [
        ([], b""),
        ([], b"\x00" * 7),
        ([], b"\x00" * 9),
        (["--batch"], b"\x00" * 3),
        (["--batch"], b"\x00" * 15),
        (["--bad-flag"], b""),
    ]:
        r = run_elf(args, inp)
        assert r.returncode == 2, f"expected rc=2 for {args} len={len(inp)}, got {r.returncode}"
        neg_ok += 1

    # 5. Hygiene check
    forbidden = [
        f for f in os.listdir(DIR)
        if f.endswith(".js") or f.endswith(".mjs") or ".mcpbackup" in f
    ]
    assert not forbidden, f"forbidden={forbidden}"

    print(
        f"SELFTEST_OK={st_ok}/2 "
        f"BATCH_PARITY=261/261 "
        f"WIRE_PARITY={wire_ok}/24 "
        f"NEG_OK={neg_ok}/6 "
        f"FORBIDDEN_FILES={len(forbidden)}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
