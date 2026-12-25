#!/usr/bin/env python3
"""Differential parity + negative fail-closed suite for gs_greenchat_dex_spot_economics.elf
vs. exact Python reference port of /srv/projects/green_chat/server/src/core/dex_spot_economics.ts.
Runs the ELF under env -i PATH=''.
"""
import json
import os
import subprocess

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_greenchat_dex_spot_economics.elf")
BPS = 10_000


def fee_ceil(amount, bp):
    if amount == 0 or bp == 0:
        return 0
    return (amount * bp + BPS - 1) // BPS


def ref_eval(req):
    (buy_u, min_buy_u, q_obs, q_exp, now, taker_bp, target_bp,
     has_min_net, min_net_buy, has_budget, payer, c_obs, c_exp,
     net_u, app_u, fail_u, infra_u, part_u, ear_u) = req
    if buy_u <= 0 or min_buy_u <= 0 or min_buy_u > buy_u:
        return (False, -1, -1_000_000_000)
    if q_obs < 0 or q_exp < 0 or q_exp <= q_obs or now < 0 or q_obs > now:
        return (False, -1, -1_000_000_000)
    if not (0 <= taker_bp < BPS and 0 <= target_bp < BPS):
        return (False, -1, -1_000_000_000)
    if has_min_net not in (0, 1) or (has_min_net == 1 and min_net_buy <= 0):
        return (False, -1, -1_000_000_000)
    if has_budget not in (0, 1):
        return (False, -1, -1_000_000_000)

    min_fee = fee_ceil(min_buy_u, taker_bp)
    min_net_out = min_buy_u - min_fee
    target_contrib = fee_ceil(buy_u, target_bp)
    mc = -1_000_000_000
    plat_cost = None
    if has_budget == 1:
        if c_obs < 0 or c_exp < 0 or c_exp <= c_obs or payer not in (0, 1):
            return (False, -1, -1_000_000_000)
        if any(v < 0 for v in (net_u, app_u, fail_u, infra_u, part_u, ear_u)) or c_obs > now:
            return (False, -1, -1_000_000_000)
        total = net_u + app_u + fail_u + infra_u + part_u + ear_u
        cust_nat = (net_u + app_u + fail_u) if payer == 1 else 0
        plat_cost = total - cust_nat
        mc = min_fee - plat_cost

    reason = 0
    if q_exp <= now:
        reason = 1
    elif min_net_out <= 0:
        reason = 2
    elif has_min_net == 1 and min_net_out < min_net_buy:
        reason = 3
    elif has_budget == 0:
        reason = 4
    elif c_exp <= now:
        reason = 5
    elif plat_cost is None or mc <= 0 or mc < target_contrib:
        reason = 6
    return (True, reason, mc)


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
        [1000000, 990000, 1000, 2000, 1500, 30, 3, 0, 0, 1, 0, 1000, 2000, 500, 200, 100, 100, 50, 50],
        [1000000, 990000, 1000, 2000, 1500, 30, 3, 0, 0, 1, 1, 1000, 2000, 50000, 20000, 10000, 100, 50, 50],
        [1000000, 990000, 1000, 2000, 1500, 30, 3, 0, 0, 1, 0, 1000, 2000, 50000, 20000, 10000, 100, 50, 50],
        [1000000, 990000, 1000, 1500, 1500, 30, 3, 0, 0, 1, 0, 1000, 2000, 10, 10, 10, 10, 10, 10],
        [100, 1, 1000, 2000, 1500, 1, 0, 0, 0, 1, 0, 1000, 2000, 0, 0, 0, 0, 0, 0],
        [1000000, 990000, 1000, 2000, 1500, 30, 3, 1, 988000, 1, 0, 1000, 2000, 10, 10, 10, 10, 10, 10],
        [1000000, 990000, 1000, 2000, 1500, 30, 3, 1, 987030, 1, 0, 1000, 2000, 10, 10, 10, 10, 10, 10],
        [1000000, 990000, 1000, 2000, 1500, 30, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [1000000, 990000, 1000, 2000, 1500, 30, 3, 0, 0, 1, 0, 1000, 1500, 10, 10, 10, 10, 10, 10],
        [10000, 10000, 1000, 2000, 1500, 10, 0, 0, 0, 1, 0, 1000, 2000, 10, 0, 0, 0, 0, 0],
        [10000, 10000, 1000, 2000, 1500, 10, 0, 0, 0, 1, 0, 1000, 2000, 9, 0, 0, 0, 0, 0],
        [1000, 1001, 1000, 2000, 1500, 30, 3, 0, 0, 1, 0, 1000, 2000, 0, 0, 0, 0, 0, 0],
        [1000, 900, 1600, 2000, 1500, 30, 3, 0, 0, 1, 0, 1000, 2000, 0, 0, 0, 0, 0, 0],
        [1000, 900, 1000, 2000, 1500, 30, 3, 0, 0, 1, 0, 1600, 2000, 0, 0, 0, 0, 0, 0],
        [1000, 900, 1000, 2000, 1500, 10000, 3, 0, 0, 1, 0, 1000, 2000, 0, 0, 0, 0, 0, 0],
        [1000, 900, 1000, 2000, 1500, 30, 3, 0, 0, 1, 2, 1000, 2000, 0, 0, 0, 0, 0, 0],
    ]

    # Deterministic LCG fuzzing (same seed as verify-dex-spot-economics.mjs, 104 cases)
    seed = 0x23A519D3
    def nxt():
        nonlocal seed
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        return seed

    for _ in range(104):
        buy = 1 + (nxt() % 50_000_000)
        min_buy = 1 + (nxt() % buy)
        q_obs = nxt() % 10000
        q_exp = q_obs + 1 + (nxt() % 5000)
        now = q_obs + (nxt() % 6000)
        taker_bp = nxt() % 500
        target_bp = nxt() % 50
        has_mn = 1 if (nxt() % 3 == 0) else 0
        min_net = max(1, min_buy - (nxt() % max(2, min_buy // 50))) if has_mn else 0
        has_b = 0 if (nxt() % 6 == 0) else 1
        payer = nxt() % 2
        c_obs = nxt() % (now + 1)
        c_exp = c_obs + 1 + (nxt() % 6000)
        cases.append([
            buy, min_buy, q_obs, q_exp, now, taker_bp, target_bp,
            has_mn, min_net, has_b, payer, c_obs, c_exp,
            nxt() % 20000, nxt() % 10000, nxt() % 5000, nxt() % 2000, nxt() % 5000, nxt() % 5000,
        ])

    checked = 0
    for idx, req in enumerate(cases):
        exp_ok, exp_r, exp_mc = ref_eval(req)
        p = run_elf(["--eval"] + [str(x) for x in req])
        d = json.loads(p.stdout)
        if not exp_ok:
            assert p.returncode == 2 and d["ok"] is False and d["reason"] == -1, f"case {idx}: {p.returncode} {d}"
        else:
            assert p.returncode == 0 and d["ok"] is True, f"case {idx}: {p.returncode} {d}"
            assert d["reason"] == exp_r and d["minContribution"] == exp_mc, (
                f"case {idx}: got ({d['reason']}, {d['minContribution']}) exp ({exp_r}, {exp_mc})"
            )
        checked += 1

    # Negative CLI fail-closed checks (6 cases)
    neg = [
        [],
        ["--bad"],
        ["--eval", "1", "2"],
        ["--eval"] + ["abc"] + ["0"] * 18,
        ["--eval"] + ["1000", "1001", "1000", "2000", "1500", "30", "3", "0", "0", "1", "0", "1000", "2000", "0", "0", "0", "0", "0", "0"],
        ["--eval"] + ["1000", "900", "1000", "2000", "1500", "10000", "3", "0", "0", "1", "0", "1000", "2000", "0", "0", "0", "0", "0", "0"],
    ]
    for args in neg:
        p = run_elf(args)
        assert p.returncode == 2, f"neg {args}: expected rc=2, got {p.returncode}"
        checked += 1

    print(f"GREENCHAT_DEX_SPOT_ECONOMICS_PARITY_PASS={checked}/{checked}")


if __name__ == "__main__":
    main()
