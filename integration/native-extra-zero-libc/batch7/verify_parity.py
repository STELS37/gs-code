#!/usr/bin/env python3
import json
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_gc_formula_contracts_gate.elf")

TRIM_UNITS = [
    9, 10, 11, 12, 13, 32, 160, 5760,
    8192, 8193, 8194, 8195, 8196, 8197, 8198, 8199, 8200, 8201, 8202,
    8232, 8233, 8239, 8287, 12288, 65279,
]
NON_TRIM = [-1, 0, 8, 14, 31, 33, 65, 159, 161, 8191, 8203, 12287, 65278, 65280, 65535]


def run_elf(args):
    return subprocess.run(
        [ELF] + args,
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
        assert r.returncode == 0, f"flags={flags} rc={r.returncode}"
        d = json.loads(r.stdout.decode("utf-8"))
        assert d["ok"] is True
        assert d["contracts"] == 4
        assert d["trim_units"] == 25
        assert d["changed_helper_rejected"] is True
        assert d["checks"] > 200000
        st_ok += 1

    # 2. All 25 ECMAScript trim units must exit 0
    trim_pos = 0
    for c in TRIM_UNITS:
        r = run_elf(["--check-trim", str(c)])
        assert r.returncode == 0 and json.loads(r.stdout)["trim"] is True
        trim_pos += 1

    # 3. Non-trim boundary units must exit 3
    trim_neg = 0
    for c in NON_TRIM:
        r = run_elf(["--check-trim", str(c)])
        assert r.returncode == 3 and json.loads(r.stdout)["trim"] is False
        trim_neg += 1

    # 4. limb16 domain checks
    limb_ok = 0
    for v in [0, 1, 255, 65535]:
        r = run_elf(["--check-limb16", str(v)])
        assert r.returncode == 0 and json.loads(r.stdout)["limb16"] is True
        limb_ok += 1
    for v in [-1, -65535, 65536, 2147483647]:
        r = run_elf(["--check-limb16", str(v)])
        assert r.returncode == 3 and json.loads(r.stdout)["limb16"] is False
        limb_ok += 1

    # 5. Negative fail-closed CLI (exit 2)
    bad_cli = 0
    for args in [["--check-trim", "abc"], ["--check-limb16", ""], ["--unknown"], ["--check-trim"]]:
        r = run_elf(args)
        assert r.returncode == 2
        bad_cli += 1

    # 6. Hygiene
    forbidden = [
        f for f in os.listdir(DIR)
        if f.endswith(".js") or f.endswith(".mjs") or ".mcpbackup" in f
    ]
    assert not forbidden, f"forbidden={forbidden}"

    print(
        f"SELFTEST_OK={st_ok}/3 "
        f"TRIM_POS={trim_pos}/25 "
        f"TRIM_NEG={trim_neg}/{len(NON_TRIM)} "
        f"LIMB16_OK={limb_ok}/8 "
        f"BAD_CLI_OK={bad_cli}/4 "
        f"FORBIDDEN_FILES={len(forbidden)}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
