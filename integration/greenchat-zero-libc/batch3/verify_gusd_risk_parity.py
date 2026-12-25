#!/usr/bin/env python3
"""Differential parity suite for gs_greenchat_gusd_risk.elf against GreenChat gusd_risk.ts."""
import os
import random
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_gusd_risk.elf")
MONEY_BASE = 1_000_000_000


def ref_eval(circ, res, avail_in, p_price, p_at, b_price, b_at, now, stale_sec, max_depeg, max_div, outflow):
    avail = avail_in if avail_in > 0 else 0
    headroom = (res - circ) if (res > circ and circ >= 0 and res >= 0) else 0
    avail_headroom = (avail - circ) if (avail > circ and circ >= 0) else 0
    cov = "-" if (circ <= 0 or res < 0) else str((res * 10_000) // circ)
    p_valid = p_price > 0
    b_valid = b_price > 0
    p_age = max(0, now - p_at) if p_valid else None
    b_age = max(0, now - b_at) if b_valid else None
    p_fresh = bool(p_valid and p_at <= now + 60 and p_age <= stale_sec)
    b_fresh = bool(b_valid and b_at <= now + 60 and b_age <= stale_sec)
    p_depeg = ((abs(p_price - MONEY_BASE) * 10_000) // MONEY_BASE) if p_valid else None
    b_depeg = ((abs(b_price - MONEY_BASE) * 10_000) // MONEY_BASE) if b_valid else None
    div = ((abs(p_price - b_price) * 10_000) // MONEY_BASE) if (p_valid and b_valid) else None
    backed = circ >= 0 and res >= 0 and res >= circ

    reason = "ok"
    if circ < 0 or res < 0: reason = "ledger_invariant"
    elif not backed: reason = "reserve_shortfall"
    elif avail < circ: reason = "reserve_liquidity_shortfall"
    elif not p_fresh or not b_fresh: reason = "oracle_stale"
    elif div is None or div > max_div: reason = "oracle_divergence"
    elif (p_depeg is None or p_depeg > max_depeg or b_depeg is None or b_depeg > max_depeg): reason = "stable_depeg"
    elif outflow > 0 and avail_headroom < outflow: reason = "treasury_limit"

    healthy = "1" if reason == "ok" else "0"
    pd = "-" if p_depeg is None else str(p_depeg)
    bd = "-" if b_depeg is None else str(b_depeg)
    dv = "-" if div is None else str(div)
    return f"{healthy} {reason} {headroom} {avail_headroom} {cov} {'1' if p_fresh else '0'} {pd} {'1' if b_fresh else '0'} {bd} {dv}"


def run_elf(payload: str, expect_ok=True):
    p = subprocess.run(
        ["env", "-i", "PATH=", ELF, "--eval"],
        input=payload.encode("utf-8"),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    if expect_ok and p.returncode != 0:
        raise AssertionError(f"rc={p.returncode}: {p.stderr.decode()}")
    if not expect_ok and p.returncode == 0:
        raise AssertionError(f"expected failure for {payload!r}")
    return p


def main():
    NOW = 1_760_000_000
    targeted = [
        (10**12, 105 * 10**10, 104 * 10**10, 1_000_500_000, NOW - 10, 999_800_000, NOW - 20, NOW, 300, 100, 75, 0),
        (0, 5 * 10**11, 5 * 10**11, MONEY_BASE, NOW, MONEY_BASE, NOW + 60, NOW, 300, 100, 75, 0),
        (-1, 100, 100, MONEY_BASE, NOW, MONEY_BASE, NOW, NOW, 300, 100, 75, 0),
        (100, -1, 100, MONEY_BASE, NOW, MONEY_BASE, NOW, NOW, 300, 100, 75, 0),
        (10**12, 10**12 - 1, 10**12, MONEY_BASE, NOW, MONEY_BASE, NOW, NOW, 300, 100, 75, 0),
        (10**12, 10**12, 10**12 - 1, MONEY_BASE, NOW, MONEY_BASE, NOW, NOW, 300, 100, 75, 0),
        (10**12, 10**12, 10**12, MONEY_BASE, NOW - 301, MONEY_BASE, NOW, NOW, 300, 100, 75, 0),
        (10**12, 10**12, 10**12, MONEY_BASE, NOW, MONEY_BASE, NOW + 61, NOW, 300, 100, 75, 0),
        (10**12, 10**12, 10**12, 0, NOW, MONEY_BASE, NOW, NOW, 300, 100, 75, 0),
        (10**12, 10**12, 10**12, MONEY_BASE, NOW, 992_000_000, NOW, NOW, 300, 100, 75, 0),
        (10**12, 10**12, 10**12, 989_000_000, NOW, 989_000_000, NOW, NOW, 300, 100, 75, 0),
        (10**12, 105 * 10**10, 104 * 10**10, MONEY_BASE, NOW, MONEY_BASE, NOW, NOW, 300, 100, 75, 4 * 10**10 + 1),
        (10**12, 105 * 10**10, 104 * 10**10, MONEY_BASE, NOW, MONEY_BASE, NOW, NOW, 300, 100, 75, 4 * 10**10),
    ]
    rng = random.Random(20261225)
    fuzz = []
    for _ in range(100):
        circ = rng.choice([-5, 0, 1, 10**9, 10**12, 5 * 10**12])
        res = rng.choice([-1, 0, circ, circ + 10**10, circ + 5 * 10**10, max(0, circ - 1)])
        avail = rng.choice([-10, 0, max(0, circ - 1), circ, res])
        pp = rng.choice([0, 985_000_000, 990_000_000, 999_500_000, MONEY_BASE, 1_005_000_000, 1_015_000_000])
        bp = rng.choice([0, 985_000_000, 990_000_000, 999_500_000, MONEY_BASE, 1_005_000_000, 1_015_000_000])
        pa = NOW + rng.choice([-400, -300, -10, 0, 60, 61])
        ba = NOW + rng.choice([-400, -300, -10, 0, 60, 61])
        outflow = rng.choice([0, 1, 10**10, 10**11])
        fuzz.append((circ, res, avail, pp, pa, bp, ba, NOW, 300, 100, 75, outflow))

    lines = ["R " + " ".join(str(x) for x in t) for t in targeted + fuzz]
    exp = [ref_eval(*t) for t in targeted + fuzz]
    got = run_elf("\n".join(lines) + "\n", expect_ok=True).stdout.decode("utf-8").splitlines()
    if got != exp:
        for i, (g, e) in enumerate(zip(got, exp)):
            if g != e:
                raise AssertionError(f"case {i} mismatch:\nGOT={g}\nEXP={e}")
        raise AssertionError(f"len mismatch {len(got)} vs {len(exp)}")

    neg_cases = [
        "X 1 2\n",
        "R 1 2 3\n",
        "R 1 2 3 4 5 6 7 8 -1 100 75 0\n",
        "R 1 2 3 4 5 6 7 8 300 -1 75 0\n",
        "R 1 2 3 4 5 6 7 8 300 100 -1 0\n",
    ]
    for nc in neg_cases:
        run_elf(nc, expect_ok=False)

    total = len(targeted) + len(fuzz) + len(neg_cases)
    print(f"GREENCHAT_GUSD_RISK_PARITY_PASS={total}/{total}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
