#!/usr/bin/env python3
"""Differential parity + negative fail-closed suite for gs_greenchat_capital_liquidity_stress.elf
vs. exact Python reference port of /srv/projects/green_chat/server/src/core/capital_liquidity_stress.ts.
Runs the ELF under env -i PATH=''.
"""
import json
import os
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_greenchat_capital_liquidity_stress.elf")
BPS = 10_000


def ref_oracle(req):
    now, snap, max_age, dep, cand = req[:5]
    base = req[5:11]
    out = req[11:17]
    red = req[17:23]

    if now < 0 or snap < 0 or max_age <= 0 or snap > now or dep < 0 or cand < 0:
        return (False, -1, -1, -1)
    for i in range(6):
        if out[i] < 0 or red[i] < 0 or red[i] > 10_000:
            return (False, -1, -1, -1)
        if i > 0 and (out[i] < out[i - 1] or red[i] < red[i - 1]):
            return (False, -1, -1, -1)

    mask = 0
    if now - snap > max_age:
        mask |= 1
    for i in range(6):
        if base[i] < 0:
            mask |= (1 << (1 + i))
    force_closed = mask != 0

    max_safe = dep
    scen_mask = 0
    first_breach = -1
    for i in range(6):
        redeemable = (cand * red[i]) // BPS
        locked = cand - redeemable
        residual = base[i] - out[i] - locked
        avail = base[i] - out[i]
        if avail < 0:
            cap = 0
        else:
            locked_bp = BPS - red[i]
            cap = dep if locked_bp == 0 else min(dep, (avail * BPS) // locked_bp)
        if cap < max_safe:
            max_safe = cap
        if residual < 0:
            if first_breach < 0:
                first_breach = i
            scen_mask |= (1 << (7 + i))

    if cand > dep:
        scen_mask |= 8192
    if force_closed:
        max_safe = 0
    safe = (not force_closed) and scen_mask == 0 and cand <= max_safe
    if not safe and not force_closed and scen_mask == 0:
        scen_mask |= 16384
    return (True, max_safe, mask | scen_mask, first_breach)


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
        # targeted from verify-capital-liquidity-stress.mjs
        [2000, 1950, 300, 5000000, 2000000, 3000000, 3500000, 4000000, 4500000, 5000000, 6000000, 500000, 700000, 900000, 1000000, 1200000, 1500000, 0, 1000, 3000, 6000, 9000, 10000],
        [2000, 1950, 300, 5000000, 5000000, 100000, 100000, 100000, 100000, 100000, 100000, 100000, 100000, 100000, 100000, 100000, 100000, 10000, 10000, 10000, 10000, 10000, 10000],
        [2500, 1950, 300, 5000000, 1000000, 3000000, 3500000, 4000000, 4500000, 5000000, 6000000, 0, 0, 0, 0, 0, 0, 5000, 5000, 5000, 5000, 5000, 5000],
        [2000, 1950, 300, 5000000, 1000000, 3000000, 3500000, -1, 4500000, 5000000, 6000000, 0, 0, 0, 0, 0, 0, 5000, 5000, 5000, 5000, 5000, 5000],
        [2000, 1950, 300, 1000000, 1000001, 5000000, 5000000, 5000000, 5000000, 5000000, 5000000, 0, 0, 0, 0, 0, 0, 10000, 10000, 10000, 10000, 10000, 10000],
        # invalid inputs
        [2000, 1950, 300, 5000000, 1000000, 3000000, 3500000, 4000000, 4500000, 5000000, 6000000, 500, 400, 500, 500, 500, 500, 0, 0, 0, 0, 0, 0],
        [2000, 1950, 300, 5000000, 1000000, 3000000, 3500000, 4000000, 4500000, 5000000, 6000000, 0, 0, 0, 0, 0, 0, 0, 5000, 4000, 5000, 5000, 5000],
        [1000, 1001, 300, 5000000, 1000000, 3000000, 3500000, 4000000, 4500000, 5000000, 6000000, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [2000, 1950, 0, 5000000, 1000000, 3000000, 3500000, 4000000, 4500000, 5000000, 6000000, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        # zero candidate capacity sizing
        [2000, 2000, 60, 10000000, 0, 500000, 1000000, 2000000, 3000000, 4000000, 5000000, 100000, 200000, 300000, 400000, 500000, 600000, 0, 0, 2500, 5000, 7500, 10000],
        # large 64-bit values testing zero-__udivti3 u128 division
        [1000, 1000, 60, 10**18, 10**17, 5 * 10**17, 5 * 10**17, 5 * 10**17, 5 * 10**17, 5 * 10**17, 5 * 10**17, 10**17, 10**17, 10**17, 10**17, 10**17, 10**17, 5000, 5000, 5000, 5000, 5000, 5000],
        [1000, 1000, 60, 10**18, 10**17 + 1, 5 * 10**17, 5 * 10**17, 5 * 10**17, 5 * 10**17, 5 * 10**17, 5 * 10**17, 4 * 10**17, 4 * 10**17, 4 * 10**17, 4 * 10**17, 4 * 10**17, 4 * 10**17, 0, 0, 0, 0, 0, 0],
    ]

    # Single negative base headroom for each of the 6 horizons
    for h in range(6):
        b = [1000000] * 6
        b[h] = -5
        cases.append([2000, 1950, 300, 5000000, 1000] + b + [0] * 6 + [0] * 6)

    # Single scenario breach for each of the 6 horizons
    for h in range(6):
        b = [500000] * 6
        b[h] = 100
        cases.append([2000, 1950, 300, 5000000, 200] + b + [0] * 6 + [0] * 6)

    # Same deterministic LCG fuzzing as verify-capital-liquidity-stress.mjs (111 cases)
    seed = 0x25574E55
    def nxt():
        nonlocal seed
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        return seed

    for _ in range(111):
        snap = nxt() % 50000
        now = snap + (nxt() % 1000)
        max_age = 1 + (nxt() % 1200)
        dep = nxt() % 20_000_000
        cand = nxt() % 22_000_000
        base, out, red = [], [], []
        cur_out = 0
        cur_red = 0
        for _h in range(6):
            base.append(-(nxt() % 10000) if (nxt() % 25 == 0) else (nxt() % 20_000_000))
            cur_out += nxt() % 3_000_000
            out.append(cur_out)
            cur_red = min(10000, cur_red + (nxt() % 3000))
            red.append(cur_red)
        cases.append([now, snap, max_age, dep, cand] + base + out + red)

    checked = 0
    for idx, req in enumerate(cases):
        exp_ok, exp_max, exp_mask, exp_fb = ref_oracle(req)
        p = run_elf(["--eval"] + [str(x) for x in req])
        if not exp_ok:
            assert p.returncode == 2, f"case {idx}: expected rc=2, got {p.returncode}: {p.stdout}"
            d = json.loads(p.stdout)
            assert d["ok"] is False and d["maxSafe"] == -1 and d["mask"] == -1
        else:
            assert p.returncode == 0, f"case {idx}: expected rc=0, got {p.returncode}: {p.stdout} {p.stderr}"
            d = json.loads(p.stdout)
            assert d["ok"] is True, f"case {idx}: {d}"
            assert d["maxSafe"] == exp_max, f"case {idx} maxSafe: got {d['maxSafe']} exp {exp_max}"
            assert d["mask"] == exp_mask, f"case {idx} mask: got {d['mask']} exp {exp_mask}"
            assert d["firstBreach"] == exp_fb, f"case {idx} firstBreach: got {d['firstBreach']} exp {exp_fb}"
        checked += 1

    # Negative CLI fail-closed checks (6 cases)
    neg_cli = [
        [],
        ["--bad"],
        ["--eval", "1", "2"],
        ["--eval"] + ["abc"] + ["0"] * 22,
        ["--eval"] + ["1000", "1000", "60", "-1", "0"] + ["0"] * 18,
        ["--eval"] + ["1000", "1000", "60", "1000", "0"] + ["0"] * 12 + ["0", "0", "0", "0", "0", "10001"],
    ]
    for args in neg_cli:
        p = run_elf(args)
        assert p.returncode == 2, f"neg {args}: expected rc=2, got {p.returncode}"
        checked += 1

    print(f"GREENCHAT_CAPITAL_LIQUIDITY_STRESS_PARITY_PASS={checked}/{checked}")


if __name__ == "__main__":
    main()
