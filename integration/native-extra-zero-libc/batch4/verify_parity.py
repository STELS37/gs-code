#!/usr/bin/env python3
import json
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_formula_laws_gate.elf")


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
    selftest_ok = 0
    for flags in [[], ["--selftest"], ["--json"]]:
        r = run_elf(flags)
        assert r.returncode == 0, f"flags={flags} rc={r.returncode} err={r.stderr!r}"
        d = json.loads(r.stdout.decode("utf-8"))
        assert d["ok"] is True
        assert d["laws_positive"] == 3
        assert d["laws_inconclusive"] == 1
        assert d["cases_unsat"] == 3
        assert d["mutations_rejected"] == 3
        assert d["checks"] > 0
        selftest_ok += 1

    # 2. Positive laws (exit 0, status=positive)
    pos_ok = 0
    for name in ["integer-complement", "signed-de-morgan", "unit-alternative"]:
        r = run_elf(["--check-law", name])
        assert r.returncode == 0, f"law={name} rc={r.returncode}"
        d = json.loads(r.stdout.decode("utf-8"))
        assert d["law"] == name and d["status"] == "positive" and d["checks"] > 0
        pos_ok += 1

    # 3. Inconclusive law (exit 3, status=inconclusive)
    inc_ok = 0
    r = run_elf(["--check-law", "pointwise-undo-write"])
    assert r.returncode == 3
    d = json.loads(r.stdout.decode("utf-8"))
    assert d["law"] == "pointwise-undo-write" and d["status"] == "inconclusive"
    inc_ok += 1

    # 4. Mutated laws must be rejected (exit 3, status=counterexample)
    neg_ok = 0
    for name in [
        "integer-complement-mutated",
        "signed-de-morgan-mutated",
        "unit-alternative-mutated",
    ]:
        r = run_elf(["--check-law", name])
        assert r.returncode == 3, f"mut={name} rc={r.returncode}"
        d = json.loads(r.stdout.decode("utf-8"))
        assert d["law"] == name and d["status"] == "counterexample"
        neg_ok += 1

    # 5. Bad CLI args (exit 2)
    bad_cli = 0
    for args in [["--check-law", "nonexistent"], ["--bad-flag"], ["--check-law"]]:
        r = run_elf(args)
        assert r.returncode == 2, f"args={args} rc={r.returncode}"
        bad_cli += 1

    # 6. Hygiene check
    forbidden = [
        f for f in os.listdir(DIR)
        if f.endswith(".js") or f.endswith(".mjs") or ".mcpbackup" in f
    ]
    assert not forbidden, f"forbidden={forbidden}"

    print(
        f"SELFTEST_OK={selftest_ok}/3 "
        f"POS_OK={pos_ok}/3 "
        f"INC_OK={inc_ok}/1 "
        f"NEG_MUT_OK={neg_ok}/3 "
        f"BAD_CLI_OK={bad_cli}/3 "
        f"FORBIDDEN_FILES={len(forbidden)}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
