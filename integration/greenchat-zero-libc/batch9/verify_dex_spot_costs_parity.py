#!/usr/bin/env python3
"""Differential parity + negative fail-closed suite for gs_greenchat_dex_spot_costs.elf
vs. exact Python reference port of /srv/projects/green_chat/server/src/core/dex_spot_costs.ts.
Runs the ELF under env -i PATH=''.
"""
import json
import os
import subprocess

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_greenchat_dex_spot_costs.elf")
BPS = 10_000


def fee_ceil(amount, bp):
    if amount == 0 or bp == 0:
        return 0
    return (amount * bp + BPS - 1) // BPS


def ceil_ratio(val, num, den):
    return (val * num + den - 1) // den


def ref_eval(req):
    (buy_u, taker_bp, swap_gas, swap_max_fee, swap_extra,
     app_count, app0_gas, app0_max_fee, app0_extra, app1_gas, app1_max_fee, app1_extra,
     fail_res, val_nat, val_buy, infra_u, fixed_partner, partner_bp, ear_bp, fee_class) = req
    if buy_u <= 0 or not (0 <= taker_bp < BPS):
        return (False, -1, -1)
    if swap_gas <= 0 or swap_max_fee <= 0 or swap_extra < 0 or app_count not in (0, 1, 2):
        return (False, -1, -1)
    if fail_res < 0 or val_nat <= 0 or val_buy <= 0 or infra_u < 0 or fixed_partner < 0:
        return (False, -1, -1)
    if not (0 <= partner_bp <= BPS and 0 <= ear_bp <= BPS and partner_bp + ear_bp <= BPS):
        return (False, -1, -1)
    if fee_class not in (0, 1, 2, 3):
        return (False, -1, -1)

    swap_nat = swap_gas * swap_max_fee + swap_extra
    app_nat = 0
    if app_count >= 1:
        if app0_gas <= 0 or app0_max_fee <= 0 or app0_extra < 0:
            return (False, -1, -1)
        app_nat += app0_gas * app0_max_fee + app0_extra
    if app_count >= 2:
        if app1_gas <= 0 or app1_max_fee <= 0 or app1_extra < 0:
            return (False, -1, -1)
        app_nat += app1_gas * app1_max_fee + app1_extra

    net_u = ceil_ratio(swap_nat, val_buy, val_nat)
    app_u = ceil_ratio(app_nat, val_buy, val_nat)
    fail_u = ceil_ratio(fail_res, val_buy, val_nat)
    exp_fee = fee_ceil(buy_u, taker_bp)
    canon_ear = (exp_fee - exp_fee // 6) if fee_class == 1 else 0
    alloc_ear = fee_ceil(exp_fee, ear_bp)
    ear = max(canon_ear, alloc_ear)
    partner_u = fixed_partner + fee_ceil(exp_fee, partner_bp)
    total = net_u + app_u + fail_u + infra_u + partner_u + ear
    return (True, total, ear)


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
        [1000000, 30, 150000, 100, 5000, 0, 0, 0, 0, 0, 0, 0, 10000, 1000, 2500, 100, 50, 500, 200, 0],
        [1000000, 150, 120000, 80, 0, 1, 50000, 80, 1000, 0, 0, 0, 5000, 1000, 3000, 0, 0, 1000, 200, 1],
        [1000000, 150, 120000, 80, 0, 2, 50000, 80, 1000, 30000, 80, 500, 5000, 1000, 3000, 10, 20, 1000, 9000, 1],
        [500000, 50, 100000, 50, 200, 1, 40000, 50, 0, 0, 0, 0, 0, 500, 500, 100, 0, 2000, 3000, 2],
        [500000, 50, 100000, 50, 200, 0, 0, 0, 0, 0, 0, 0, 0, 500, 500, 100, 0, 2000, 3000, 3],
        [15000, 100, 1000, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1],
        [1000000, 30, 150000, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1000, 2500, 0, 0, 6000, 4001, 0],
        [1000000, 30, 150000, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2500, 0, 0, 0, 0, 0],
        [1000000, 10000, 150000, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1000, 2500, 0, 0, 0, 0, 0],
        [1000000, 30, 150000, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1000, 2500, 0, 0, 0, 0, 4],
    ]

    # Deterministic LCG fuzzing (same seed as verify-dex-spot-costs.mjs, 110 cases)
    seed = 0x24C057B1
    def nxt():
        nonlocal seed
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        return seed

    for _ in range(110):
        buy = 1 + (nxt() % 50_000_000)
        taker_bp = nxt() % 500
        swap_gas = 1 + (nxt() % 500_000)
        swap_max = 1 + (nxt() % 100_000)
        swap_ex = nxt() % 1_000_000
        app_c = nxt() % 3
        a0g = 1 + (nxt() % 200_000) if app_c >= 1 else 0
        a0m = 1 + (nxt() % 100_000) if app_c >= 1 else 0
        a0e = nxt() % 500_000 if app_c >= 1 else 0
        a1g = 1 + (nxt() % 200_000) if app_c >= 2 else 0
        a1m = 1 + (nxt() % 100_000) if app_c >= 2 else 0
        a1e = nxt() % 500_000 if app_c >= 2 else 0
        fail_r = nxt() % 1_000_000
        val_n = 1 + (nxt() % 500_000)
        val_b = 1 + (nxt() % 500_000)
        infra = nxt() % 50_000
        f_part = nxt() % 50_000
        p_bp = nxt() % 6000
        e_bp = nxt() % (10001 - p_bp)
        fc = nxt() % 4
        cases.append([buy, taker_bp, swap_gas, swap_max, swap_ex, app_c, a0g, a0m, a0e, a1g, a1m, a1e, fail_r, val_n, val_b, infra, f_part, p_bp, e_bp, fc])

    checked = 0
    for idx, req in enumerate(cases):
        exp_ok, exp_tot, exp_ear = ref_eval(req)
        p = run_elf(["--eval"] + [str(x) for x in req])
        d = json.loads(p.stdout)
        if not exp_ok:
            assert p.returncode == 2 and d["ok"] is False and d["total"] == -1, f"case {idx}: {p.returncode} {d}"
        else:
            assert p.returncode == 0 and d["ok"] is True, f"case {idx}: {p.returncode} {d}"
            assert d["total"] == exp_tot and d["earmarked"] == exp_ear, (
                f"case {idx}: got ({d['total']}, {d['earmarked']}) exp ({exp_tot}, {exp_ear})"
            )
        checked += 1

    # Negative CLI fail-closed checks (6 cases)
    neg = [
        [],
        ["--bad"],
        ["--eval", "1", "2"],
        ["--eval"] + ["xyz"] + ["0"] * 19,
        ["--eval"] + ["1000000", "30", "150000", "100", "0", "3", "1", "1", "0", "1", "1", "0", "0", "1000", "2500", "0", "0", "0", "0", "0"],
        ["--eval"] + ["1000000", "30", "150000", "100", "0", "0", "0", "0", "0", "0", "0", "0", "0", "1000", "2500", "0", "0", "6000", "4001", "0"],
    ]
    for args in neg:
        p = run_elf(args)
        assert p.returncode == 2, f"neg {args}: expected rc=2, got {p.returncode}"
        checked += 1

    print(f"GREENCHAT_DEX_SPOT_COSTS_PARITY_PASS={checked}/{checked}")


if __name__ == "__main__":
    main()
