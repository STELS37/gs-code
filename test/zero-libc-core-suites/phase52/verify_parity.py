#!/usr/bin/env python3
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_state_journal_core_harness.elf")


def fnv1a_step(h, v):
    u = v & 0xFFFFFFFFFFFFFFFF
    for _ in range(8):
        h ^= u & 0xFF
        h = (h * 1099511628211) & 0xFFFFFFFFFFFFFFFF
        u >>= 8
    return h


def ref_hash(bal, sav, rev, exp_rev, s1, s2):
    h = 14695981039346656037
    for x in (bal, sav, rev, exp_rev, s1, s2):
        h = fnv1a_step(h, x)
    return f"{h:016x}"


def run(args):
    p = subprocess.run([ELF] + args, env={"PATH": ""}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip()


def main():
    passed = 0
    total = 0

    def check(name, cond, detail=""):
        nonlocal passed, total
        total += 1
        if cond:
            passed += 1
        else:
            print(f"FAIL: {name}: {detail}", file=sys.stderr)

    # 1. Selftest
    rc, out = run(["--selftest"])
    check("selftest", rc == 0 and out == "SELFTEST_PASS native_state_journal=8/8", f"{rc} {out}")

    # 2. Apply atomic 2-step (100,25,0,0,10,20)
    rc, out = run(["apply", "100", "25", "0", "0", "10", "20"])
    h = ref_hash(70, 55, 1, 0, 10, 20)
    check("apply_2step", rc == 0 and f"APPLIED bal=70 sav=55 rev=1 written=2 inv_eval=0 post_eval=0 hash={h}" == out, f"{rc} {out}")

    # 3. Apply stale revision
    rc, out = run(["apply", "70", "55", "1", "0", "10", "20"])
    check("apply_stale_rev", rc == 1 and out == "REJECTED reason=stale_revision", f"{rc} {out}")

    # 4. Apply no-op
    rc, out = run(["apply", "70", "55", "1", "1", "0", "0"])
    h = ref_hash(70, 55, 2, 1, 0, 0)
    check("apply_noop", rc == 0 and f"APPLIED bal=70 sav=55 rev=2 written=0 inv_eval=0 post_eval=0 hash={h}" == out, f"{rc} {out}")

    # 5. Apply atomic reject step 2 overflow
    rc, out = run(["apply", "70", "55", "2", "2", "1", "100"])
    check("apply_step2_reject", rc == 1 and out == "REJECTED reason=transfer_invariant", f"{rc} {out}")

    # 6. Apply step 1+2 after checkpoint
    rc, out = run(["apply", "70", "55", "2", "2", "1", "2"])
    h = ref_hash(67, 58, 3, 2, 1, 2)
    check("apply_post_ckpt", rc == 0 and f"APPLIED bal=67 sav=58 rev=3 written=2 inv_eval=0 post_eval=0 hash={h}" == out, f"{rc} {out}")

    # 7. Apply initial invariant fail
    rc, out = run(["apply", "-1", "25", "0", "0", "0", "0"])
    check("apply_init_inv", rc == 1 and out == "REJECTED reason=initial_invariant", f"{rc} {out}")

    # 8. Apply negative step fail
    rc, out = run(["apply", "100", "25", "0", "0", "-5", "1"])
    check("apply_neg_step", rc == 1 and out == "REJECTED reason=transfer_invariant", f"{rc} {out}")

    # 9. Checksum OK
    rc, out = run(["checksum", "67", "58", "3", "2", "1", "2", "67"])
    h = ref_hash(67, 58, 3, 2, 1, 2)
    check("checksum_ok", rc == 0 and out == f"CHECKSUM_OK hash={h}", f"{rc} {out}")

    # 10. Checksum mismatch (tamper bal 67 -> 999)
    rc, out = run(["checksum", "67", "58", "3", "2", "1", "2", "999"])
    h_bad = ref_hash(999, 58, 3, 2, 1, 2)
    check("checksum_tamper", rc == 1 and out == f"CHECKSUM_MISMATCH expected={h} actual={h_bad}", f"{rc} {out}")

    # 11. Evolution mode 0 PROVEN
    rc, out = run(["evolve", "0", "5", "10", "15", "7"])
    check("evolve_proven", rc == 0 and out == "EVOLVE status=PROVEN violations=0 witness_x=0 witness_other=7", f"{rc} {out}")

    # 12. Evolution mode 1 FAILED (mask 1)
    rc, out = run(["evolve", "1", "0", "0", "0", "7"])
    check("evolve_tightened_fail", rc == 1 and out == "EVOLVE status=FAILED violations=1 witness_x=0 witness_other=7", f"{rc} {out}")

    # 13. Evolution mode 2 FAILED (mask 3)
    rc, out = run(["evolve", "2", "0", "0", "0", "7"])
    check("evolve_both_fail", rc == 1 and out == "EVOLVE status=FAILED violations=3 witness_x=0 witness_other=7", f"{rc} {out}")

    # 14. Evolution mode 3 UNREACHABLE
    rc, out = run(["evolve", "3", "0", "0", "0", "7"])
    check("evolve_unreachable", rc == 1 and out == "EVOLVE status=UNREACHABLE violations=0 witness_x=0 witness_other=7", f"{rc} {out}")

    # 15. Concrete snapshot rejected (count=0 < 10)
    rc, out = run(["evolve", "4", "0", "0", "0", "0"])
    check("evolve_concrete_reject", rc == 1 and out == "EVOLVE status=REJECTED violations=1 witness_x=0 witness_other=7", f"{rc} {out}")

    # 16. Concrete snapshot admitted (count=20 >= 10)
    rc, out = run(["evolve", "4", "20", "0", "0", "0"])
    check("evolve_concrete_admit", rc == 0 and out == "EVOLVE status=ADMITTED violations=0 witness_x=0 witness_other=7", f"{rc} {out}")

    # 17. Negative fail-closed: invalid args
    rc, out = run(["apply", "abc", "0", "0", "0", "0", "0"])
    check("bad_args", rc == 2 and "ERROR" in out, f"{rc} {out}")

    # 18. Negative fail-closed: unknown subcommand
    rc, out = run(["bogus"])
    check("bad_cmd", rc == 2 and "USAGE" in out, f"{rc} {out}")

    print(f"PARITY_PASS {passed}/{total}")
    sys.exit(0 if passed == total else 1)


if __name__ == "__main__":
    main()
