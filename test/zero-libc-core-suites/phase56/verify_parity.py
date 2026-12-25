#!/usr/bin/env python3
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_deployment_core_harness.elf")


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
    check("selftest", rc == 0 and out == "SELFTEST_PASS native_deployment=8/8", f"{rc} {out}")

    # 2. Normal activate 1, 2 (no recovery)
    rc, out = run(["seq", "0", "1", "2", "0", "0"])
    check("seq_1_2", rc == 0 and out == "DEPLOY gen=2 active=2 highest=2", f"{rc} {out}")

    # 3. Activate 1, 2 then recover 1 (highest stays 2)
    rc, out = run(["seq", "0", "1", "2", "1", "0"])
    check("seq_recover_1", rc == 0 and out == "DEPLOY gen=3 active=1 highest=2", f"{rc} {out}")

    # 4. Duplicate activate rejected
    rc, out = run(["seq", "0", "1", "1", "0", "0"])
    check("seq_dup", rc == 1 and out == "REJECTED reason=already_activated", f"{rc} {out}")

    # 5. Stale expectedGeneration rejected
    rc, out = run(["seq", "1", "1", "2", "0", "0"])
    check("seq_stale", rc == 1 and out == "REJECTED reason=revision_conflict", f"{rc} {out}")

    # 6. Below minimumRevision rejected
    rc, out = run(["seq", "0", "1", "2", "0", "2"])
    check("seq_below_min", rc == 1 and out == "REJECTED reason=below_minimum", f"{rc} {out}")

    # 7. Recover unknown rev rejected
    rc, out = run(["seq", "0", "1", "2", "3", "0"])
    check("seq_rec_unknown", rc == 1 and out == "REJECTED reason=unknown_or_active", f"{rc} {out}")

    # 8. Recover already-active rev rejected
    rc, out = run(["seq", "0", "1", "2", "2", "0"])
    check("seq_rec_active", rc == 1 and out == "REJECTED reason=unknown_or_active", f"{rc} {out}")

    # 9. Invalid rev 0 rejected
    rc, out = run(["seq", "0", "0", "2", "0", "0"])
    check("seq_invalid_rev", rc == 1 and out == "REJECTED reason=invalid_revision", f"{rc} {out}")

    # 10. Port allowed
    rc, out = run(["port", "1", "1", "0", "8", "8"])
    check("port_ok", rc == 0 and out == "PORT_ALLOWED", f"{rc} {out}")

    # 11. Port access denied (no write grant)
    rc, out = run(["port", "1", "0", "0", "8", "8"])
    check("port_denied", rc == 1 and out == "PORT_REJECTED reason=access_denied", f"{rc} {out}")

    # 12. Port redirect blocked
    rc, out = run(["port", "1", "1", "1", "0", "8"])
    check("port_redir", rc == 1 and out == "PORT_REJECTED reason=redirect_blocked", f"{rc} {out}")

    # 13. Port capacity exceeded
    rc, out = run(["port", "1", "1", "0", "9", "8"])
    check("port_cap", rc == 1 and out == "PORT_REJECTED reason=capacity_exceeded", f"{rc} {out}")

    # 14. Sig verified
    rc, out = run(["sig", "1", "1", "0"])
    check("sig_ok", rc == 0 and out == "SIG_VERIFIED", f"{rc} {out}")

    # 15. Sig unknown backend
    rc, out = run(["sig", "0", "1", "0"])
    check("sig_backend", rc == 1 and out == "SIG_REJECTED reason=unknown_backend", f"{rc} {out}")

    # 16. Sig invalid signature
    rc, out = run(["sig", "1", "0", "0"])
    check("sig_invalid", rc == 1 and out == "SIG_REJECTED reason=invalid_signature", f"{rc} {out}")

    # 17. Sig checksum mismatch
    rc, out = run(["sig", "1", "1", "1"])
    check("sig_corrupt", rc == 1 and out == "SIG_REJECTED reason=checksum_mismatch", f"{rc} {out}")

    # 18. Negative fail-closed: bad args
    rc, out = run(["sig", "abc", "1", "0"])
    check("bad_args", rc == 2 and "ERROR" in out, f"{rc} {out}")

    # 19. Negative fail-closed: unknown command
    rc, out = run(["bogus"])
    check("bad_cmd", rc == 2 and "USAGE" in out, f"{rc} {out}")

    print(f"PARITY_PASS {passed}/{total}")
    sys.exit(0 if passed == total else 1)


if __name__ == "__main__":
    main()
