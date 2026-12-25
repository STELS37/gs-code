#!/usr/bin/env python3
import json
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_collection_lemma_gate.elf")

VALID_LEMMAS = [
    "write-length",
    "helper-length",
    "separate-header-word",
    "negative-write",
    "append-length",
    "conditional-shape",
    "pointwise-undo-write",
    "overwrite-pointwise",
    "write-from-self",
    "write-read-equation",
    "empty-concat",
]

INVALID_LEMMAS = [
    "invalid-index-is-not-written",
    "different-restore-index",
    "restore-different-array",
    "restore-wrong-value",
    "conditional-length-is-not-fixed",
    "wrong-fallback",
    "eager-unused-partial-argument",
    "partial-fallback",
]


def run_elf(args):
    return subprocess.run(
        [ELF] + args,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
    )


def main():
    # 1. Verify selftest / default / --json
    selftest_ok = 0
    for flags in [[], ["--selftest"], ["--json"]]:
        r = run_elf(flags)
        assert r.returncode == 0, f"flags={flags} rc={r.returncode} err={r.stderr!r}"
        data = json.loads(r.stdout.decode("utf-8"))
        assert data["ok"] is True
        assert data["valid"] == 11
        assert data["invalid_rejected"] == 8
        assert data["checks"] > 0
        selftest_ok += 1

    # 2. Verify every valid lemma individually (exit 0, valid=true)
    pos_ok = 0
    for name in VALID_LEMMAS:
        r = run_elf(["--check-lemma", name])
        assert r.returncode == 0, f"valid lemma {name} rc={r.returncode}"
        data = json.loads(r.stdout.decode("utf-8"))
        assert data["lemma"] == name and data["valid"] is True and data["checks"] > 0
        pos_ok += 1

    # 3. Verify every invalid lemma is rejected (exit 3, valid=false)
    neg_ok = 0
    for name in INVALID_LEMMAS:
        r = run_elf(["--check-lemma", name])
        assert r.returncode == 3, f"invalid lemma {name} rc={r.returncode}"
        data = json.loads(r.stdout.decode("utf-8"))
        assert data["lemma"] == name and data["valid"] is False and data["checks"] > 0
        neg_ok += 1

    # 4. Negative fail-closed CLI cases (exit 2)
    bad_cli = 0
    for args in [
        ["--check-lemma", "nonexistent-lemma"],
        ["--unknown-flag"],
        ["--check-lemma"],
    ]:
        r = run_elf(args)
        assert r.returncode == 2, f"bad args {args} rc={r.returncode}"
        bad_cli += 1

    # 5. Hygiene check: zero .js/.mjs/.mcpbackup* files in batch3/
    forbidden = [
        f for f in os.listdir(DIR)
        if f.endswith(".js") or f.endswith(".mjs") or ".mcpbackup" in f
    ]
    assert not forbidden, f"forbidden files: {forbidden}"

    print(
        f"SELFTEST_OK={selftest_ok}/3 "
        f"POS_OK={pos_ok}/{len(VALID_LEMMAS)} "
        f"NEG_OK={neg_ok}/{len(INVALID_LEMMAS)} "
        f"BAD_CLI_OK={bad_cli}/3 "
        f"FORBIDDEN_FILES={len(forbidden)}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
