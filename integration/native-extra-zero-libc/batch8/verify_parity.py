#!/usr/bin/env python3
import json
import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_source_context_example_gate.elf")
I64_MAX = (1 << 63) - 1
I64_MIN = -(1 << 63)


def run_elf(args, data=b""):
    return subprocess.run(
        [ELF] + args,
        input=data,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
    )


def main():
    # 1. Selftest modes
    st_ok = 0
    for flags in [[], ["--selftest"], ["--json"]]:
        r = run_elf(flags)
        assert r.returncode == 0
        d = json.loads(r.stdout.decode("utf-8"))
        assert d == {
            "ok": True,
            "quote_cases": 42,
            "tracking_cases": 8,
            "overflow_rejected": 2,
            "isolation_verified": True,
        }, d
        st_ok += 1

    # 2. --quote wire parity
    quote_ok = 0
    for q, p in [(I64_MIN, 50), (-1, 10), (0, 99), (3, -7), (12, 250), (1000, 1000)]:
        exp = (0 if q < 0 else q) * p
        r = run_elf(["--quote"], struct.pack("<qq", q, p))
        assert r.returncode == 0 and r.stderr == b""
        assert struct.unpack("<q", r.stdout)[0] == exp
        quote_ok += 1

    # 3. --tracking wire parity
    trk_ok = 0
    for v in [I64_MIN, -17, -1, 0, 1, 100, I64_MAX - 17]:
        r = run_elf(["--tracking"], struct.pack("<q", v))
        assert r.returncode == 0 and r.stderr == b""
        assert struct.unpack("<q", r.stdout)[0] == v + 17
        trk_ok += 1

    # 4. Negative overflow (exit 3) and framing/CLI (exit 2)
    neg_ovf = 0
    r = run_elf(["--quote"], struct.pack("<qq", I64_MAX, 2))
    assert r.returncode == 3
    neg_ovf += 1
    r = run_elf(["--tracking"], struct.pack("<q", I64_MAX - 16))
    assert r.returncode == 3
    neg_ovf += 1

    neg_cli = 0
    for args, inp in [
        (["--quote"], b"\x00" * 8),
        (["--quote"], b"\x00" * 17),
        (["--tracking"], b""),
        (["--tracking"], b"\x00" * 9),
        (["--bad"], b""),
    ]:
        r = run_elf(args, inp)
        assert r.returncode == 2
        neg_cli += 1

    # 5. Hygiene
    forbidden = [
        f for f in os.listdir(DIR)
        if f.endswith(".js") or f.endswith(".mjs") or ".mcpbackup" in f
    ]
    assert not forbidden, f"forbidden={forbidden}"

    print(
        f"SELFTEST_OK={st_ok}/3 "
        f"QUOTE_OK={quote_ok}/6 "
        f"TRACKING_OK={trk_ok}/7 "
        f"NEG_OVF_OK={neg_ovf}/2 "
        f"NEG_CLI_OK={neg_cli}/5 "
        f"FORBIDDEN_FILES={len(forbidden)}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
