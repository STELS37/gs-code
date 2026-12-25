#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "native_postgres_core_harness.elf")


def msg(tag, body=b""):
    return tag + struct.pack(">I", len(body) + 4) + body


def ref_sum(phase, a, b):
    if phase == 0:
        return msg(b"P", b"\x00SELECT $1::int4 + $2::int4\x00" + struct.pack(">HII", 2, 23, 23))
    if phase == 1:
        body = (
            b"\x00\x00"
            + struct.pack(">HHH", 1, 1, 2)
            + struct.pack(">II", 4, a & 0xFFFFFFFF)
            + struct.pack(">II", 4, b & 0xFFFFFFFF)
            + struct.pack(">HH", 1, 1)
        )
        return msg(b"B", body)
    if phase == 2:
        return msg(b"E", b"\x00" + struct.pack(">I", 0))
    return msg(b"S")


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
    check("selftest", rc == 0 and out == "SELFTEST_PASS native_postgres=8/8", f"{rc} {out}")

    # 2-5. Simple tags S/H/X/c
    for op, tag in [(6, b"S"), (7, b"H"), (8, b"X"), (14, b"c")]:
        exp = msg(tag)
        rc, out = run(["tag", str(op)])
        check(f"tag_{tag.decode()}", rc == 0 and out == f"FRAME len={len(exp)} hex={exp.hex()}", f"{rc} {out}")

    # 6-17. native_postgres_sum across 3 parameter pairs x 4 phases
    for a, b in [(41, 1), (-17, 5), (-2147483648, 2147483647)]:
        for phase in range(4):
            exp = ref_sum(phase, a, b)
            rc, out = run(["sum", str(phase), str(a), str(b)])
            check(f"sum_p{phase}_{a}_{b}", rc == 0 and out == f"FRAME len={len(exp)} hex={exp.hex()}", f"{rc} {out}")

    # 18. Streaming receiver split
    rc, out = run(["receive", "10", "4"])
    check("recv_split", rc == 0 and out == "RECV status=1 c1=4 c2=7 total=11", f"{rc} {out}")

    # 19. Streaming receiver huge frame rejected
    rc, out = run(["receive", str(0x7FFFFFFF), "5"])
    check("recv_huge", rc == 1 and out == "RECV status=3 reason=invalid_length", f"{rc} {out}")

    # 20. Streaming receiver < 4 rejected
    rc, out = run(["receive", "3", "2"])
    check("recv_short", rc == 1 and out == "RECV status=3 reason=invalid_length", f"{rc} {out}")

    # 21. Metadata OK
    rc, out = run(["meta", "12", "23"])
    check("meta_ok", rc == 0 and out == "META_OK", f"{rc} {out}")

    # 22. Metadata negative length rejected
    rc, out = run(["meta", "-1", "23"])
    check("meta_neg_len", rc == 1 and out == "META_REJECTED", f"{rc} {out}")

    # 23. Metadata overflow oid rejected
    rc, out = run(["meta", "0", str(0x100000000)])
    check("meta_ovf_oid", rc == 1 and out == "META_REJECTED", f"{rc} {out}")

    # 24. Negative fail-closed: bad phase
    rc, out = run(["sum", "9", "0", "0"])
    check("bad_phase", rc == 2 and "ERROR" in out, f"{rc} {out}")

    # 25. Negative fail-closed: unknown command
    rc, out = run(["bogus"])
    check("bad_cmd", rc == 2 and "USAGE" in out, f"{rc} {out}")

    print(f"PARITY_PASS {passed}/{total}")
    sys.exit(0 if passed == total else 1)


if __name__ == "__main__":
    main()
