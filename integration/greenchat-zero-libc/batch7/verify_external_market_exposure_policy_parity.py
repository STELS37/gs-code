#!/usr/bin/env python3
"""Differential parity + negative fail-closed suite for gs_greenchat_external_market_exposure_policy.elf
vs. exact Python reference port of /srv/projects/green_chat/server/src/core/external_market_exposure_policy.ts.
Runs the ELF under env -i PATH=''.
"""
import json
import os
import subprocess

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_greenchat_external_market_exposure_policy.elf")
BPS = 10_000


def ceil_div(v, d):
    return 0 if v == 0 else ((v - 1) // d) + 1


def req_reserve(uncov, p_base, p_quote, stress_bp):
    if uncov == 0:
        return 0
    return ceil_div(uncov * p_quote * (BPS + stress_bp), p_base * BPS)


def ref_eval(req):
    (liab, back, dep, comm_this, comm_other, p_base, p_quote,
     max_liab, util_bp, single_bp, stress_bp, side, intent) = req
    if any(v < 0 for v in (liab, back, dep, comm_this, comm_other)):
        return (False, -1, -1)
    if p_base <= 0 or p_quote <= 0 or max_liab <= 0:
        return (False, -1, -1)
    if not (1 <= util_bp <= 10_000 and 1 <= single_bp <= 10_000 and 0 <= stress_bp <= 5_000):
        return (False, -1, -1)
    if single_bp > util_bp or side not in (0, 1) or intent <= 0:
        return (False, -1, -1)

    selling = side == 1
    sell_exc = selling and intent > liab
    liab_after = (liab if sell_exc else liab - intent) if selling else (liab + intent)
    uncov_before = max(0, liab - back)
    uncov_after = max(0, liab_after - back)
    req_before = req_reserve(uncov_before, p_base, p_quote, stress_bp)
    req_after = req_reserve(uncov_after, p_base, p_quote, stress_bp)
    res_lim = (dep * util_bp) // BPS
    single_lim = (dep * single_bp) // BPS
    additional = max(0, req_after - comm_this) if not selling else 0
    target_this = min(comm_this, req_after) if selling else max(req_after, comm_this)
    total_after = comm_other + target_this

    if selling:
        return (True, 10, -1) if sell_exc else (True, 1, req_after)
    if liab_after > max_liab:
        return (True, 11, req_after)
    if comm_this < req_before:
        return (True, 12, req_after)
    if comm_other + comm_this > res_lim:
        return (True, 13, req_after)
    if total_after > res_lim:
        return (True, 14, req_after)
    if additional > single_lim:
        return (True, 15, req_after)
    return (True, 2, req_after)


def run_elf(args):
    return subprocess.run(
        [ELF] + args,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=False,
    )


def main():
    cases = [
        [1000, 200, 10000, 0, 99999, 100, 250, 5000, 8000, 2000, 500, 1, 400],
        [1000, 200, 10000, 0, 0, 100, 250, 5000, 8000, 2000, 500, 1, 1000],
        [1000, 200, 10000, 0, 0, 100, 250, 5000, 8000, 2000, 500, 1, 1001],
        [0, 0, 10000, 0, 0, 100, 250, 5000, 8000, 2000, 500, 1, 1],
        [4500, 4500, 100000, 0, 0, 100, 100, 5000, 8000, 5000, 0, 0, 501],
        [1000, 0, 100000, 999, 0, 100, 100, 5000, 8000, 5000, 0, 0, 100],
        [1000, 0, 10000, 1000, 7001, 100, 100, 5000, 8000, 5000, 0, 0, 100],
        [1000, 0, 10000, 1000, 6500, 100, 100, 5000, 8000, 5000, 0, 0, 600],
        [1000, 0, 10000, 1000, 0, 100, 100, 5000, 8000, 1000, 1000, 0, 1000],
        [1000, 500, 100000, 600, 1000, 100, 105, 5000, 8000, 2000, 500, 0, 500],
        [1000, 2000, 1000, 0, 0, 100, 500, 5000, 5000, 5000, 5000, 0, 1000],
        [1000, 0, 10000, 5000, 0, 100, 100, 5000, 8000, 100, 0, 0, 500],
        [50000, 12345, 50000000, 900000, 100000, 333, 777, 100000, 9500, 3000, 2500, 0, 7777],
    ]

    # Deterministic LCG fuzzing (same seed as verify-external-market-exposure-policy.mjs, 100 cases)
    seed = 0x5EED1234
    def nxt(m):
        nonlocal seed
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        return seed % m

    for i in range(100):
        liab = nxt(50000)
        back = nxt(60000)
        dep = nxt(2000000) + 1000
        p_base = nxt(1000) + 1
        p_quote = nxt(2000) + 1
        stress_bp = nxt(5001)
        util_bp = nxt(9000) + 1000
        single_bp = nxt(util_bp) + 1
        uncov = max(0, liab - back)
        req_b = req_reserve(uncov, p_base, p_quote, stress_bp)
        comm_this = max(0, req_b - 1) if i % 3 == 0 else req_b + nxt(5000)
        comm_other = nxt((dep * util_bp) // BPS + 5000)
        max_liab = max(1, liab + nxt(20000) - 2000)
        side = 1 if i % 4 == 0 else 0
        intent = nxt(15000) + 1
        cases.append([liab, back, dep, comm_this, comm_other, p_base, p_quote, max_liab, util_bp, single_bp, stress_bp, side, intent])

    checked = 0
    for idx, req in enumerate(cases):
        exp_ok, exp_code, exp_res = ref_eval(req)
        p = run_elf(["--eval"] + [str(x) for x in req])
        d = json.loads(p.stdout)
        assert exp_ok and p.returncode == 0, f"case {idx}: rc={p.returncode} {d}"
        assert d["ok"] is True and d["code"] == exp_code and d["requiredReserveAfter"] == exp_res, (
            f"case {idx}: got {d}, exp ({exp_code}, {exp_res})"
        )
        checked += 1

    # Negative fail-closed checks (6 cases)
    neg = [
        [],
        ["--bad"],
        ["--eval", "1", "2", "3"],
        ["--eval"] + ["0", "0", "100", "0", "0", "10", "10", "100", "1000", "2000", "0", "0", "1"],
        ["--eval"] + ["0", "0", "100", "0", "0", "10", "10", "100", "1000", "1000", "5001", "0", "1"],
        ["--eval"] + ["-1", "0", "100", "0", "0", "10", "10", "100", "1000", "1000", "0", "0", "1"],
    ]
    for args in neg:
        p = run_elf(args)
        assert p.returncode == 2, f"neg {args}: expected rc=2, got {p.returncode}"
        checked += 1

    print(f"GREENCHAT_EXPOSURE_POLICY_PARITY_PASS={checked}/{checked}")


if __name__ == "__main__":
    main()
