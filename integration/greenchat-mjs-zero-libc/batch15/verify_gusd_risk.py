#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_gusd_risk.elf")
MONEY_BASE = 1_000_000_000

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def ref_eval(circ, res, avail_in, p_price, p_fet, b_price, b_fet, now, stale_sec, max_depeg=100, max_div=75, outflow=0):
    avail = avail_in if avail_in > 0 else 0
    headroom = res - circ if (res > circ and circ >= 0 and res >= 0) else 0
    avail_hr = avail - circ if (avail > circ and circ >= 0) else 0
    cov = "null" if (circ <= 0 or res < 0) else str((res * 10_000) // circ)
    pv = p_price > 0
    bv = b_price > 0
    p_age = max(0, now - p_fet) if pv else 0
    b_age = max(0, now - b_fet) if bv else 0
    pf = 1 if (pv and p_fet <= now + 60 and p_age <= stale_sec) else 0
    bf = 1 if (bv and b_fet <= now + 60 and b_age <= stale_sec) else 0
    pd = str((abs(p_price - MONEY_BASE) * 10_000) // MONEY_BASE) if pv else "null"
    bd = str((abs(b_price - MONEY_BASE) * 10_000) // MONEY_BASE) if bv else "null"
    div = str((abs(p_price - b_price) * 10_000) // MONEY_BASE) if (pv and bv) else "null"
    backed = circ >= 0 and res >= 0 and res >= circ
    if circ < 0 or res < 0: reason = "ledger_invariant"
    elif not backed: reason = "reserve_shortfall"
    elif avail < circ: reason = "reserve_liquidity_shortfall"
    elif not pf or not bf: reason = "oracle_stale"
    elif div == "null" or int(div) > max_div: reason = "oracle_divergence"
    elif pd == "null" or int(pd) > max_depeg or bd == "null" or int(bd) > max_depeg: reason = "stable_depeg"
    elif outflow > 0 and avail_hr < outflow: reason = "treasury_limit"
    else: reason = "ok"
    healthy = 1 if reason == "ok" else 0
    return f"{healthy} {reason} {headroom} {avail_hr} {cov} {pf} {pd} {bf} {bd} {div}"

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=5/5" in r.stdout, r.stdout + r.stderr
    NOW = 1_760_000_000
    cases = [
        (1_000_000_000_000, 1_050_000_000_000, 1_040_000_000_000, 1_000_500_000, NOW - 10, 999_800_000, NOW - 20, NOW, 300, 100, 75, 0),
        (0, 500_000_000_000, 500_000_000_000, MONEY_BASE, NOW, MONEY_BASE, NOW + 60, NOW, 300, 100, 75, 0),
        (-1, 100, 100, MONEY_BASE, NOW, MONEY_BASE, NOW, NOW, 300, 100, 75, 0),
        (100, -50, 100, MONEY_BASE, NOW, MONEY_BASE, NOW, NOW, 300, 100, 75, 0),
        (10_000_000_000_000, 9_999_999_999_999, 9_999_999_999_999, MONEY_BASE, NOW, MONEY_BASE, NOW, NOW, 300, 100, 75, 0),
        (10_000_000_000_000, 12_000_000_000_000, 9_500_000_000_000, MONEY_BASE, NOW, MONEY_BASE, NOW, NOW, 300, 100, 75, 0),
        (1_000_000_000_000, 1_000_000_000_000, 1_000_000_000_000, MONEY_BASE, NOW - 301, MONEY_BASE, NOW - 5, NOW, 300, 100, 75, 0),
        (1_000_000_000_000, 1_000_000_000_000, 1_000_000_000_000, MONEY_BASE, NOW, MONEY_BASE, NOW + 61, NOW, 300, 100, 75, 0),
        (1_000_000_000_000, 1_000_000_000_000, 1_000_000_000_000, MONEY_BASE, NOW, 0, 0, NOW, 300, 100, 75, 0),
        (1_000_000_000_000, 1_000_000_000_000, 1_000_000_000_000, 1_004_000_000, NOW, 996_000_000, NOW, NOW, 300, 100, 75, 0),
        (1_000_000_000_000, 1_000_000_000_000, 1_000_000_000_000, 989_000_000, NOW, 990_000_000, NOW, NOW, 300, 100, 75, 0),
        (1_000_000_000_000, 1_200_000_000_000, 1_050_000_000_000, MONEY_BASE, NOW, MONEY_BASE, NOW, NOW, 300, 100, 75, 50_000_000_001),
        (1_000_000_000_000, 1_200_000_000_000, 1_050_000_000_000, MONEY_BASE, NOW, MONEY_BASE, NOW, NOW, 300, 100, 75, 50_000_000_000),
        (500_000_000_000_000, 625_000_000_000_000, 600_000_000_000_000, 1_002_500_000, NOW - 100, 999_500_000, NOW - 50, NOW, 300, 100, 75, 99_999_999_999_999),
    ]
    parity = 0
    for c in cases:
        r = run("--eval", *[str(x) for x in c])
        assert r.returncode == 0, r.stderr
        exp = ref_eval(*c)
        assert r.stdout.strip() == exp, f"case={parity}: got={r.stdout.strip()} exp={exp}"
        parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--eval", "1", "2").returncode == 2; neg += 1
    assert run("--eval", *["bad"] * 12).returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
