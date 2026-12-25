#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for gs_greenchat_resident_rpc.elf."""
import json
import os
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_greenchat_resident_rpc.elf")
MASK32 = 0xFFFFFFFF


def run_elf(args, stdin_data=None):
    return subprocess.run(
        [ELF] + args,
        input=stdin_data,
        text=True,
        capture_output=True,
        env={},
        timeout=10,
    )


def ref_v4_forbidden(b0, b1, b2, b3):
    return (
        b0 == 0
        or b0 == 10
        or (b0 == 100 and 64 <= b1 <= 127)
        or b0 == 127
        or (b0 == 169 and b1 == 254)
        or (b0 == 172 and 16 <= b1 <= 31)
        or (b0 == 192 and b1 == 0 and b2 == 0)
        or (b0 == 192 and b1 == 0 and b2 == 2)
        or (b0 == 192 and b1 == 168)
        or (b0 == 198 and b1 in (18, 19))
        or (b0 == 198 and b1 == 51 and b2 == 100)
        or (b0 == 203 and b1 == 0 and b2 == 113)
        or b0 >= 224
    )


def ref_mul_div_u32(a, num, den):
    return ((a * num) // den) & MASK32


def ref_eval(op, a0, a1, a2, a3, a4):
    if op == 1:
        return {"status": 0, "r0": 1 if ref_v4_forbidden(a0, a1, a2, a3) else 0, "r1": 0, "r2": 0, "r3": 0}
    if op == 2:
        if a0 == 3 or a1 == 0:
            return {"status": 0, "r0": a1, "r1": 0, "r2": 0, "r3": 0}
        num, den = (2500, 15000) if a0 == 1 else (2000, 10000)
        rev = ref_mul_div_u32(a1, num, den)
        return {"status": 0, "r0": a1 - rev, "r1": rev, "r2": 0, "r3": 0}
    if op == 3:
        amt, minS, lockD, kyc, susp = a0, a1, a2, a3, a4
        if susp != 0:
            return {"status": 0, "r0": 0, "r1": 0, "r2": 1, "r3": 0}
        if kyc < 1:
            return {"status": 0, "r0": 0, "r1": 0, "r2": 2, "r3": 0}
        if amt < minS:
            return {"status": 0, "r0": 0, "r1": 0, "r2": 3, "r3": 0}
        if lockD < 7:
            return {"status": 0, "r0": 0, "r1": 0, "r2": 4, "r3": 0}
        tier = 3 if lockD >= 90 else (2 if lockD >= 30 else 1)
        return {"status": 0, "r0": 1, "r1": tier, "r2": 0, "r3": 0}
    if op == 4:
        baseF, maxF, prio, gasL, cap = a0, a1, a2, a3, a4
        if not (gasL > 0 and maxF >= baseF and prio <= maxF):
            return {"status": 0, "r0": 0, "r1": 0, "r2": 0, "r3": 0}
        sumP = (baseF + prio) & MASK32
        eff = sumP if sumP < maxF else maxF
        prod = gasL * maxF
        hi = (prod >> 32) & MASK32
        cost = prod & MASK32
        if hi != 0:
            return {"status": 0, "r0": 0, "r1": eff, "r2": 0, "r3": 0}
        ok = 1 if (cap == 0 or cost <= cap) else 0
        return {"status": 0, "r0": ok, "r1": eff, "r2": cost, "r3": 0}
    if op == 5:
        fG, tG, amt, bp = a0, a1, a2, a3
        if bp > 10000:
            return {"status": 1, "r0": 0, "r1": 0, "r2": 0, "r3": 0}
        if fG == 1 and tG == 1:
            return {"status": 0, "r0": 1, "r1": 0, "r2": amt, "r3": 0}
        if bp == 0 or amt == 0:
            return {"status": 0, "r0": 0, "r1": 0, "r2": amt, "r3": 0}
        fee = ref_mul_div_u32(amt, bp, 10000)
        return {"status": 0, "r0": 0, "r1": fee, "r2": amt - fee, "r3": 0}
    if op == 6:
        kind, w, h, dur, sz = a0, a1, a2, a3, a4
        aok = w > 0 and h > 0 and w <= 65535 and h <= 65535 and 20 * w >= h and w <= 20 * h
        if kind == 1:
            ok = aok and 1000 <= dur <= 180000 and 0 < sz <= 104857600
        elif kind == 2:
            ok = aok and dur <= 60000 and 0 < sz <= 52428800
        else:
            ok = False
        return {"status": 0, "r0": 1 if ok else 0, "r1": 1 if aok else 0, "r2": 0, "r3": 0}
    if op == 7:
        mode, hs, hb, ic = a0, a1, a2, a3
        m = mode if mode in (1, 2) else 0
        if m == 0:
            return {"status": 0, "r0": 0, "r1": 0, "r2": 1, "r3": 0}
        if ic != 0 or m == 1:
            return {"status": 0, "r0": 1 if hs != 0 else 0, "r1": 0, "r2": 0, "r3": 0}
        return {"status": 0, "r0": 1 if hs != 0 else 0, "r1": 1 if hb != 0 else 0, "r2": 0, "r3": 0}
    if op == 8:
        kl, ttl, alnum = a0, a1, a2
        ok = alnum == 1 and 6 <= kl <= 64 and 60 <= ttl <= 2592000
        return {"status": 0, "r0": 1 if ok else 0, "r1": 0, "r2": 0, "r3": 0}
    return {"status": 1, "r0": 0, "r1": 0, "r2": 0, "r3": 0}


def main():
    passed = 0
    total = 0

    def check(cond, msg):
        nonlocal passed, total
        total += 1
        if not cond:
            print(f"FAIL: {msg}", file=sys.stderr)
            sys.exit(1)
        passed += 1

    # 1. --selftest
    r = run_elf(["--selftest"])
    check(r.returncode == 0 and json.loads(r.stdout) == {"ok": True, "selftest": 8, "laws": 8}, f"selftest: {r.stdout}")

    # 2. --verify-laws
    r = run_elf(["--verify-laws"])
    d = json.loads(r.stdout)
    check(r.returncode == 0 and d.get("ok") is True and d.get("laws") == 8 and d.get("checks", 0) >= 150, f"verify-laws: {r.stdout}")

    # 3. Differential parity across all 8 ops
    vectors = [
        # op 1: netguard_v4
        (1, 0, 0, 0, 0, 0),
        (1, 10, 0, 0, 1, 0),
        (1, 100, 64, 0, 1, 0),
        (1, 100, 128, 0, 1, 0),
        (1, 127, 0, 0, 1, 0),
        (1, 169, 254, 169, 254, 0),
        (1, 172, 16, 0, 1, 0),
        (1, 172, 32, 0, 1, 0),
        (1, 192, 0, 0, 1, 0),
        (1, 192, 0, 2, 1, 0),
        (1, 192, 168, 1, 1, 0),
        (1, 198, 18, 0, 1, 0),
        (1, 198, 51, 100, 1, 0),
        (1, 203, 0, 113, 1, 0),
        (1, 224, 0, 0, 1, 0),
        (1, 8, 8, 8, 8, 0),
        (1, 1, 1, 1, 1, 0),
        # op 2: fee_split
        (2, 1, 0, 0, 0, 0),
        (2, 1, 15000, 0, 0, 0),
        (2, 1, 100000000, 0, 0, 0),
        (2, 2, 10000, 0, 0, 0),
        (2, 2, 99999, 0, 0, 0),
        (2, 3, 50000, 0, 0, 0),
        # op 3: yield_eligibility
        (3, 500, 100, 90, 1, 1),
        (3, 500, 100, 90, 0, 0),
        (3, 50, 100, 90, 1, 0),
        (3, 500, 100, 6, 1, 0),
        (3, 500, 100, 7, 1, 0),
        (3, 500, 100, 30, 1, 0),
        (3, 500, 100, 90, 1, 0),
        # op 4: evm_fees
        (4, 10, 20, 5, 21000, 500000),
        (4, 10, 20, 5, 21000, 400000),
        (4, 10, 20, 5, 21000, 0),
        (4, 20, 10, 5, 21000, 0),
        (4, 10, 20, 25, 21000, 0),
        (4, 10, 100000, 5, 100000, 0),  # u32 overflow hi != 0
        # op 5: economic_policy
        (5, 1, 1, 10000, 500, 0),
        (5, 0, 1, 10000, 0, 0),
        (5, 0, 1, 10000, 50, 0),
        (5, 0, 1, 100000000, 250, 0),
        # op 6: social_media
        (6, 1, 1920, 1080, 5000, 1048576),
        (6, 1, 1920, 1080, 999, 1048576),
        (6, 1, 100, 2001, 5000, 1048576),
        (6, 2, 1000, 1000, 60000, 52428800),
        (6, 2, 1000, 1000, 60001, 52428800),
        (6, 9, 1000, 1000, 5000, 1000),
        # op 7: notify_render
        (7, 0, 1, 1, 0, 0),
        (7, 9, 1, 1, 0, 0),  # unknown fails closed to hidden
        (7, 1, 1, 1, 0, 0),
        (7, 2, 1, 1, 0, 0),
        (7, 2, 1, 1, 1, 0),
        (7, 2, 0, 1, 0, 0),
        # op 8: offgrid_lifetime
        (8, 16, 3600, 1, 0, 0),
        (8, 5, 3600, 1, 0, 0),
        (8, 65, 3600, 1, 0, 0),
        (8, 16, 59, 1, 0, 0),
        (8, 16, 2592001, 1, 0, 0),
        (8, 16, 3600, 0, 0, 0),
    ]

    for v in vectors:
        exp = ref_eval(*v)
        r = run_elf(["--eval"] + [str(x) for x in v])
        got = json.loads(r.stdout)
        check(r.returncode == 0 and got == exp, f"eval {v}: got={got} exp={exp}")

    # 4. --batch resident loop parity (single spawn for all vectors)
    batch_in = "\n".join(" ".join(str(x) for x in v) for v in vectors[:16]) + "\n"
    r = run_elf(["--batch"], stdin_data=batch_in)
    lines = [ln for ln in r.stdout.strip().split("\n") if ln]
    check(r.returncode == 0 and len(lines) == 16, f"batch count: {len(lines)}")
    for v, ln in zip(vectors[:16], lines):
        check(json.loads(ln) == ref_eval(*v), f"batch {v}: {ln}")

    # 5. Negative fail-closed tests
    neg_cases = [
        [],
        ["--unknown"],
        ["--eval", "1", "2", "3"],
        ["--eval", "1", "abc", "0", "0", "0", "0"],
        ["--eval", "99", "0", "0", "0", "0", "0"],
        ["--eval", "5", "0", "0", "100", "10001", "0"],
        ["--eval", "1", "4294967296", "0", "0", "0", "0"],
    ]
    for args in neg_cases:
        r = run_elf(args)
        d = json.loads(r.stdout)
        check(r.returncode == 1 and d.get("status") == 1, f"neg {args}: rc={r.returncode} out={r.stdout}")

    # Negative malformed batch line
    r = run_elf(["--batch"], stdin_data="1 2 3\nbad line\n99 0 0 0 0 0\n")
    blines = [json.loads(ln) for ln in r.stdout.strip().split("\n") if ln]
    check(r.returncode == 0 and len(blines) == 3 and all(x["status"] == 1 for x in blines), f"batch neg: {blines}")

    print(f"GREENCHAT_RESIDENT_RPC_PARITY_PASS={passed}/{total}")


if __name__ == "__main__":
    main()
