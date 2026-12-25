#!/usr/bin/env python3
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_edit_core_harness.elf")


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
    check("selftest", rc == 0 and out == "SELFTEST_PASS native_edit=8/8", f"{rc} {out}")

    # 2. IR validation OK
    rc, out = run(["validate", "1", "1", "0", "0"])
    check("validate_ok", rc == 0 and out == "VALID", f"{rc} {out}")

    # 3. IR validation forged type
    rc, out = run(["validate", "0", "1", "0", "0"])
    check("validate_type", rc == 1 and out == "INVALID reason=type", f"{rc} {out}")

    # 4. IR validation forged hash
    rc, out = run(["validate", "1", "0", "0", "0"])
    check("validate_hash", rc == 1 and out == "INVALID reason=hash", f"{rc} {out}")

    # 5. IR validation recursive cycle
    rc, out = run(["validate", "1", "1", "1", "0"])
    check("validate_cycle", rc == 1 and out == "INVALID reason=cycle", f"{rc} {out}")

    # 6. IR validation unknown call
    rc, out = run(["validate", "1", "1", "0", "1"])
    check("validate_unknown", rc == 1 and out == "INVALID reason=unknown_call", f"{rc} {out}")

    # 7. Preview proven (sub)
    rc, out = run(["preview", "0", "0", "1", "0"])
    check("preview_proven", rc == 0 and out == "PREVIEW status=PROVEN affected_fail=0 reused=2", f"{rc} {out}")

    # 8. Preview failed (add)
    rc, out = run(["preview", "0", "0", "1", "1"])
    check("preview_failed", rc == 1 and out == "PREVIEW status=FAILED affected_fail=2 reused=1", f"{rc} {out}")

    # 9. Preview incompatible type
    rc, out = run(["preview", "0", "0", "1", "2"])
    check("preview_incompat", rc == 1 and out == "REJECTED reason=incompatible_type", f"{rc} {out}")

    # 10. Preview stale revision
    rc, out = run(["preview", "1", "0", "1", "0"])
    check("preview_stale_rev", rc == 1 and out == "REJECTED reason=stale_revision", f"{rc} {out}")

    # 11. Preview stale node hash
    rc, out = run(["preview", "0", "0", "0", "0"])
    check("preview_stale_node", rc == 1 and out == "REJECTED reason=stale_node", f"{rc} {out}")

    # 12. Checkout normal
    rc, out = run(["checkout", "10", "3"])
    check("checkout_ok", rc == 0 and out == "CHECKOUT value=7", f"{rc} {out}")

    # 13. Checkout guarded insufficient
    rc, out = run(["checkout", "10", "15"])
    check("checkout_guard", rc == 0 and out == "CHECKOUT value=10", f"{rc} {out}")

    # 14. Affine (gross=17, fee=2, x=9)
    rc, out = run(["affine", "17", "2", "9"])
    check("affine_1", rc == 0 and out == "AFFINE net=15 inverse=79 display=45 total_iter=18", f"{rc} {out}")

    # 15. Affine (gross=100, fee=10, x=7)
    rc, out = run(["affine", "100", "10", "7"])
    check("affine_2", rc == 0 and out == "AFFINE net=90 inverse=39 display=35 total_iter=14", f"{rc} {out}")

    # 16. Witness positive
    rc, out = run(["witness", "3", "2"])
    check("witness_pos", rc == 0 and out == "WITNESS band=3 outside=3 eligible=3 flag=1 distinct=4", f"{rc} {out}")

    # 17. Witness negative
    rc, out = run(["witness", "-5", "1"])
    check("witness_neg", rc == 0 and out == "WITNESS band=-5 outside=2 eligible=-5 flag=0 distinct=-4", f"{rc} {out}")

    # 18. Fixed-product elimination
    rc, out = run(["product", "3", "12"])
    check("product_ok", rc == 0 and out == "PRODUCT s0=9 s1=-6 c0=3 c1=6 c2=6 b0=3 b1=0", f"{rc} {out}")

    # 19. Negative fail-closed: bounded precondition x < 0
    rc, out = run(["product", "-1", "5"])
    check("product_neg_x", rc == 1 and out == "REJECTED reason=bounded_precondition", f"{rc} {out}")

    # 20. Negative fail-closed: invalid args / negative h
    rc, out = run(["witness", "3", "-1"])
    check("witness_neg_h", rc == 2 and "ERROR" in out, f"{rc} {out}")

    # 21. Negative fail-closed: unknown command
    rc, out = run(["bogus"])
    check("bad_cmd", rc == 2 and "USAGE" in out, f"{rc} {out}")

    print(f"PARITY_PASS {passed}/{total}")
    sys.exit(0 if passed == total else 1)


if __name__ == "__main__":
    main()
