#!/usr/bin/env python3
"""Differential parity and negative fail-closed checks for gs_gc_batch4_validators.elf."""

import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "gs_gc_batch4_validators.elf")


def run_elf(*args):
    return subprocess.run(
        [ELF, *map(str, args)],
        env={},
        capture_output=True,
        text=True,
        check=False,
    )


def ref_yield_elig(inp):
    p_present = inp[0]
    ref_ok = 1 if inp[1] == 1 else 0
    p_valid = inp[2]
    c_valid = inp[3]
    mask = 0
    if inp[4] == 0:
        mask += 8
    if inp[5] == 1:
        mask += 16
    if inp[6] == 1:
        mask += 32
    if inp[7] == 0:
        mask += 64
    if inp[8] == 0:
        mask += 128
    elif inp[9] == 0:
        mask += 256
    if inp[10] == 0:
        mask += 512
    if inp[11] == 0:
        mask += 1024
    if inp[12] == 0:
        mask += 2048
    if inp[13] == 1 and inp[14] == 0:
        mask += 4096
    if inp[15] == 1 and inp[16] == 0:
        mask += 8192
    if inp[17] == 1 and inp[18] == 0:
        mask += 16384
    if p_present != 1:
        return (0, 1, 0)
    if p_valid != 1:
        return (0, 2, ref_ok)
    if c_valid != 1:
        return (0, 4, ref_ok)
    return (1 if mask == 0 else 0, mask, ref_ok)


def ref_yield_reward(dt1, b1, v1, p1, dt2, b2, v2, p2, init_r):
    denom = 315_360_000_000
    num1 = p1 * (dt1 * (b1 + v1))
    rew1, rem1 = divmod(num1, denom)
    num2 = rem1 + p2 * (dt2 * (b2 + v2))
    rew2, rem2 = divmod(num2, denom)
    return (init_r + rew1 + rew2, rem2)


def ref_bench_row(as_of, obs, fetched, max_age, max_lag, max_skew, promo, cap, min_cap, row_liq, pol_liq):
    mask = 0
    if obs > as_of + max_skew:
        mask += 1
    if fetched > as_of + max_skew:
        mask += 2
    if as_of >= obs and as_of - obs > max_age:
        mask += 4
    if fetched - obs > max_lag:
        mask += 8
    if promo != 0:
        mask += 16
    if cap <= 0:
        mask += 32
    if cap < min_cap:
        mask += 64
    if pol_liq != 0 and row_liq != pol_liq:
        mask += 128
    return mask


def ref_bench_ready(sources, min_sources, domains, min_domains, max_spread, cnt, a0, a1, a2):
    b_src = 1 if sources < min_sources else 0
    b_dom = 2 if domains < min_domains else 0
    if cnt <= 1:
        spread = 0
    elif cnt == 2:
        spread = max(a0, a1) - min(a0, a1)
    else:
        spread = max(a0, a1, a2) - min(a0, a1, a2)
    b_spr = 4 if (cnt >= 2 and spread > max_spread) else 0
    return b_src + b_dom + b_spr


def ref_evm_fee(chain_id, gas_limit, gas_price, raw_l1, raw_op):
    if chain_id in (10, 8453, 42220):
        model = "op_stack"
    elif chain_id in (1, 56, 137, 42161, 43114):
        model = "execution"
    else:
        model = "none"
    ok = 1 if (model != "none" and gas_limit > 0 and gas_price > 0) else 0
    exec_u = gas_limit * gas_price
    l1_u = (raw_l1 * 5 + 3) // 4 if model == "op_stack" else 0
    op_u = (raw_op * 5 + 3) // 4 if model == "op_stack" else 0
    return (ok, model, exec_u, l1_u, op_u, exec_u + l1_u + op_u)


def main():
    # 1. yield-elig (20 cases)
    base = [1, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    ye_cases = [base]
    for idx in range(19):
        c = list(base)
        c[idx] = 0 if base[idx] == 1 else 1
        ye_cases.append(c)
    ye_ok = 0
    for c in ye_cases:
        res = run_elf("yield-elig", *c)
        assert res.returncode == 0, f"ye rc={res.returncode} err={res.stderr}"
        exp = " ".join(map(str, ref_yield_elig(c)))
        assert res.stdout.strip() == exp, f"ye mismatch got={res.stdout.strip()} exp={exp}"
        ye_ok += 1

    # 2. yield-reward (40 deterministic LCG cases)
    state = 20261228

    def nxt():
        nonlocal state
        state = (state * 1664525 + 1013904223) & 0xFFFFFFFF
        return state

    yr_ok = 0
    for i in range(40):
        dt1 = 0 if i == 0 else (31536000 if i == 1 else nxt() % 10000000)
        b1 = nxt() % 20001
        v1 = nxt() % 20001
        p1 = 0 if i == 2 else (nxt() % 5000001)
        same = (i % 5 == 0)
        dt2 = 0 if i == 3 else (nxt() % 10000000)
        b2 = b1 if same else (nxt() % 20001)
        v2 = v1 if same else (nxt() % 20001)
        p2 = p1 if same else (nxt() % 5000001)
        init_r = nxt() % 1000000
        res = run_elf("yield-reward", dt1, b1, v1, p1, dt2, b2, v2, p2, init_r)
        assert res.returncode == 0, f"yr rc={res.returncode} case={i}"
        exp = " ".join(map(str, ref_yield_reward(dt1, b1, v1, p1, dt2, b2, v2, p2, init_r)))
        assert res.stdout.strip() == exp, f"yr mismatch case={i} got={res.stdout.strip()} exp={exp}"
        yr_ok += 1

    # 3. bench-row (12 cases)
    br_cases = [
        (1000, 950, 960, 100, 50, 10, 0, 1000, 500, 1, 1),
        (1000, 1011, 1012, 100, 50, 10, 0, 1000, 500, 1, 1),
        (1000, 800, 900, 100, 50, 10, 0, 1000, 500, 1, 1),
        (1000, 950, 960, 100, 50, 10, 1, 1000, 500, 1, 1),
        (1000, 950, 960, 100, 50, 10, 0, 0, 500, 1, 1),
        (1000, 950, 960, 100, 50, 10, 0, 200, 500, 1, 1),
        (1000, 950, 960, 100, 50, 10, 0, 1000, 500, 2, 1),
        (1000, 950, 960, 100, 50, 10, 0, 1000, 500, 2, 0),
        (1000, 1020, 1030, 100, 5, 10, 1, 0, 500, 3, 1),
        (1000, 1000, 1000, 0, 0, 0, 0, 1, 1, 3, 3),
        (500, 490, 500, 10, 10, 0, 0, 50, 50, 2, 2),
        (500, 489, 500, 10, 10, 0, 0, 49, 50, 1, 2),
    ]
    br_ok = 0
    for c in br_cases:
        res = run_elf("bench-row", *c)
        assert res.returncode == 0, f"br rc={res.returncode} c={c}"
        exp = str(ref_bench_row(*c))
        assert res.stdout.strip() == exp, f"br mismatch c={c} got={res.stdout.strip()} exp={exp}"
        br_ok += 1

    # 4. bench-ready (10 cases)
    bdy_cases = [
        (3, 3, 2, 2, 500, 3, 100, 200, 300),
        (2, 3, 2, 2, 500, 3, 100, 200, 300),
        (3, 3, 1, 2, 500, 3, 100, 200, 300),
        (3, 3, 2, 2, 150, 3, 100, 200, 300),
        (3, 3, 2, 2, 150, 2, 100, 250, 99999),
        (3, 3, 2, 2, 149, 2, 100, 250, 0),
        (3, 3, 2, 2, 0, 1, 50000, 0, 0),
        (3, 3, 2, 2, 0, 0, 0, 0, 0),
        (0, 1, 0, 1, 10, 3, 0, 100, 100000),
        (5, 2, 4, 2, 100000, 3, 0, 50000, 100000),
    ]
    bdy_ok = 0
    for c in bdy_cases:
        res = run_elf("bench-ready", *c)
        assert res.returncode == 0, f"bdy rc={res.returncode} c={c}"
        exp = str(ref_bench_ready(*c))
        assert res.stdout.strip() == exp, f"bdy mismatch c={c} got={res.stdout.strip()} exp={exp}"
        bdy_ok += 1

    # 5. evm-fee (80 cases matching verify-evm-fee-components.mjs)
    chains = [1, 10, 56, 137, 8453, 42161, 42220, 43114, 999, 0]
    l1_vals = [0, 1, 2, 3, 4, 100, 99999, 123456789]
    ef_ok = 0
    for ch in chains:
        for l1 in l1_vals:
            res = run_elf("evm-fee", ch, 21000, 1000000, l1, 777)
            assert res.returncode == 0, f"ef rc={res.returncode} ch={ch} l1={l1}"
            exp = " ".join(map(str, ref_evm_fee(ch, 21000, 1000000, l1, 777)))
            assert res.stdout.strip() == exp, f"ef mismatch got={res.stdout.strip()} exp={exp}"
            ef_ok += 1

    # 6. Adversarial / fail-closed (6 cases)
    adv_ok = 0
    adv_cmds = [
        [],
        ["unknown-cmd"],
        ["yield-reward", -1, 0, 0, 0, 0, 0, 0, 0, 0],
        ["bench-row", 100, 200, 150, 10, 10, 0, 0, 1, 1, 1, 1],
        ["bench-ready", 1, 0, 1, 1, 10, 1, 10, 0, 0],
        ["evm-fee", 1, -1, 100, 0, 0],
    ]
    for ac in adv_cmds:
        res = run_elf(*ac)
        assert res.returncode != 0, f"adv should fail: {ac}"
        adv_ok += 1

    total = ye_ok + yr_ok + br_ok + bdy_ok + ef_ok + adv_ok
    print(f"YIELD_ELIG={ye_ok}/{len(ye_cases)} PASS")
    print(f"YIELD_REWARD={yr_ok}/40 PASS")
    print(f"BENCH_ROW={br_ok}/{len(br_cases)} PASS")
    print(f"BENCH_READY={bdy_ok}/{len(bdy_cases)} PASS")
    print(f"EVM_FEE={ef_ok}/{len(chains)*len(l1_vals)} PASS")
    print(f"ADVERSARIAL={adv_ok}/{len(adv_cmds)} PASS")
    print(f"TOTAL={total}/{total} PASS")


if __name__ == "__main__":
    main()
