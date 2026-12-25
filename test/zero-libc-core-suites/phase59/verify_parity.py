#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for Phase 59 native_journal_packing_core_harness.elf."""
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_journal_packing_core_harness.elf")


def run(args):
    p = subprocess.run(
        ["env", "-i", "PATH=", ELF, *args],
        capture_output=True,
        text=True,
    )
    return p.returncode, p.stdout.strip()


def main():
    cases = [
        (["--selftest"], 0, "SELFTEST_PASS native_journal_packing=8/8"),
        (["layout", "103"], 0, "entries=104 packAnchors=3 tail=7 physicalFiles=11 tableBytes=792"),
        (["layout", "32"], 0, "entries=33 packAnchors=1 tail=0 physicalFiles=2 tableBytes=792"),
        (["layout", "0"], 0, "entries=1 packAnchors=0 tail=0 physicalFiles=1 tableBytes=792"),
        (["layout", "-1"], 2, "ERR=bad_rev"),
        (["hdr", "1", "1", "32", "0"], 0, "valid=1 magic=GSJPACK1 start=1 count=32"),
        (["hdr", "2", "33", "32", "0"], 0, "valid=1 magic=GSJPACK2 start=33 count=32"),
        (["hdr", "3", "1", "32", "0"], 2, "ERR=invalid_pack_header"),
        (["hdr", "1", "2", "32", "0"], 2, "ERR=invalid_pack_header"),
        (["hdr", "1", "1", "16", "0"], 2, "ERR=invalid_pack_header"),
        (["hdr", "1", "1", "32", "1"], 2, "ERR=invalid_pack_header"),
        (["offset", "792", "1024"], 0, "valid=1 offset=792"),
        (["offset", "1", "1024"], 2, "ERR=invalid_pack_index"),
        (["offset", "2048", "1024"], 2, "ERR=invalid_pack_index"),
        (["gap", "0"], 0, "contiguous=1"),
        (["gap", "7"], 2, "ERR=history_gap"),
        (["recover", "32", "1"], 0, "mixed=3 recovered=2 staging=0"),
        (["recover", "32", "99"], 2, "ERR=bad_recover"),
        (["race", "3", "64"], 0, "accepted=1 conflict=2 entries=66 physicalFiles=4"),
        (["race", "0", "64"], 2, "ERR=bad_race"),
        (["fault", "32", "1"], 0, "compactionError=1 committedRev=32 physicalFiles=33"),
        (["fault", "33", "0"], 0, "compactionError=0 committedRev=33 physicalFiles=3"),
        (["retire", "32", "17", "0"], 0, "removed=16 keptFrom=17 keptThrough=32"),
        (["retire", "32", "17", "1"], 0, "removed=0 keptFrom=17 keptThrough=32"),
        (["retire", "32", "40", "0"], 2, "ERR=bad_retire"),
        (["fpcache", "6", "16", "0", "0"], 0, "reused=0 hashed=6 size=6"),
        (["fpcache", "6", "16", "1", "0"], 0, "reused=6 hashed=0 size=6"),
        (["fpcache", "6", "16", "1", "1"], 0, "reused=5 hashed=1 size=6"),
        (["fpcache", "6", "1", "1", "0"], 0, "reused=0 hashed=6 size=1"),
        (["proof", "0", "32", "1"], 0, "proofValid=1 slot=1"),
        (["proof", "0", "32", "32"], 0, "proofValid=1 slot=32"),
        (["proof", "0", "32", "0"], 2, "ERR=invalid_proof_slot_range"),
        (["proof", "0", "32", "33"], 2, "ERR=invalid_proof_slot_range"),
        (["unknown"], 2, "ERR=unknown_cmd"),
        ([], 2, "ERR=missing_cmd"),
    ]

    passed = 0
    for args, exp_rc, exp_out in cases:
        rc, out = run(args)
        if rc != exp_rc or out != exp_out:
            print(f"FAIL args={args} got=({rc}, {out!r}) exp=({exp_rc}, {exp_out!r})")
            sys.exit(1)
        passed += 1

    print(f"PARITY_PASS {passed}/{len(cases)}")


if __name__ == "__main__":
    main()
