#!/usr/bin/env python3
"""Differential parity and negative fail-closed checks for gs_gc_batch5_validators.elf."""

import os
import re
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "gs_gc_batch5_validators.elf")


def run_elf(*args):
    return subprocess.run(
        [ELF, *map(str, args)],
        env={},
        capture_output=True,
        text=True,
        check=False,
    )


def ref_tz_check(s):
    if len(s) == 0 or len(s) > 80:
        return -1
    st = 0
    while st < len(s) and s[st] in " \t\n\r\v\f":
        st += 1
    if st >= len(s):
        return -1
    en = len(s)
    while en > st and s[en - 1] in " \t\n\r\v\f":
        en -= 1
    sub = s[st:en]
    if re.fullmatch(r"[+-]\d{2}(?::?\d{2})?", sub) or re.fullmatch(r"Etc/GMT[+-]\d{1,2}", sub, re.I):
        return -1
    return st * 256 + en


def ref_sched(count, enabled, wd, mn, wins):
    if count < 0 or count > 28 or (enabled != 0 and count == 0):
        return 0
    prev_key = 0
    for w, s, e in wins:
        if not (1 <= w <= 7 and 0 <= s < 1440 and 1 <= e <= 1440 and s < e and w * 2048 + s >= prev_key):
            return 0
        prev_key = w * 2048 + e
    if enabled == 0:
        return 1
    if not (1 <= wd <= 7 and 0 <= mn < 1440):
        return 0
    return 3 if any(w == wd and s <= mn < e for w, s, e in wins) else 2


def ref_retention(r):
    as_of, mkt, pool_bp, risk_bp, margin_bp, min_prem, min_ret, max_short, max_age = r[:9]
    prem_bp, adv_bp, max_loy, aum, twap, vip_bp, has_fc, fc_ret, fc_as_of = r[9:]
    if has_fc != 1 or fc_as_of > as_of or as_of - fc_as_of > max_age:
        retained = 0
    else:
        retained = (aum * fc_ret) // 10000
    ratio = 0 if aum <= 0 else min(10000, (twap * 10000) // aum)
    loy = (max_loy * ratio) // 10000
    comp = mkt + prem_bp + vip_bp + loy
    after = max(0, pool_bp - risk_bp - margin_bp)
    aff = min(adv_bp, after)
    pub = min(comp, aff)
    short = max(0, comp - pub)
    py = (retained * pool_bp) // 10000
    ur = (retained * pub) // 10000
    rc = (retained * risk_bp) // 10000
    mm = (retained * margin_bp) // 10000
    res = max(0, py - ur - rc)
    pr = 10000 if aum == 0 else (retained * 10000) // aum
    ws = 0 if retained == 0 else short
    mask = 0
    if prem_bp < min_prem:
        mask += 1
    if has_fc == 0 and aum > 0:
        mask += 2
    if has_fc == 1 and fc_as_of > as_of:
        mask += 4
    if has_fc == 1 and fc_as_of <= as_of and as_of - fc_as_of > max_age:
        mask += 8
    if retained > 0 and res < mm:
        mask += 16
    if pr < min_ret:
        mask += 32
    if ws > max_short:
        mask += 64
    if aum == 0:
        mask += 128
    return (res, mask)


def main():
    # 1. tz-check (14 cases)
    tz_cases = [
        "UTC",
        "Europe/Moscow",
        "  America/New_York  ",
        "",
        "   \t\n ",
        "+03",
        "-0500",
        "+05:30",
        "Etc/GMT+3",
        "etc/gmt-12",
        "Etc/GMT+123",
        "a" * 80,
        "a" * 81,
        "Asia/Tokyo",
    ]
    tz_ok = 0
    for s in tz_cases:
        res = run_elf("tz-check", s)
        assert res.returncode == 0
        assert res.stdout.strip() == str(ref_tz_check(s)), f"tz mismatch {s!r}: {res.stdout.strip()}"
        tz_ok += 1

    # 2. sched-eval (12 cases)
    sched_cases = [
        (0, 0, 1, 600, []),
        (0, 1, 1, 600, []),
        (2, 1, 1, 540, [(1, 540, 1080), (2, 540, 1080)]),
        (2, 1, 1, 1080, [(1, 540, 1080), (2, 540, 1080)]),
        (2, 1, 3, 600, [(1, 540, 1080), (2, 540, 1080)]),
        (2, 0, 3, 600, [(1, 540, 1080), (2, 540, 1080)]),
        (2, 1, 1, 600, [(1, 540, 1080), (1, 1000, 1200)]),  # overlap
        (2, 1, 1, 600, [(2, 540, 1080), (1, 540, 1080)]),  # unsorted
        (1, 1, 1, 600, [(1, 600, 600)]),                   # s == e
        (1, 1, 8, 600, [(1, 540, 1080)]),                  # bad wd
        (1, 1, 1, 1440, [(1, 540, 1080)]),                 # bad mn
        (1, 1, 7, 1439, [(7, 0, 1440)]),                   # full Sunday
    ]
    sc_ok = 0
    for count, en, wd, mn, wins in sched_cases:
        flat = [x for w in wins for x in w]
        res = run_elf("sched-eval", count, en, wd, mn, *flat)
        assert res.returncode == 0
        assert res.stdout.strip() == str(ref_sched(count, en, wd, mn, wins)), f"sched mismatch {wins}"
        sc_ok += 1

    # 3. yield-retention (10 cases)
    ret_cases = [
        [1000, 300, 1000, 100, 100, 50, 8000, 200, 500, 100, 700, 100, 100000, 50000, 50, 1, 9000, 800],
        [1000, 300, 1000, 100, 100, 150, 8000, 200, 500, 100, 700, 100, 100000, 50000, 50, 1, 9000, 800],
        [1000, 300, 1000, 100, 100, 50, 8000, 200, 500, 100, 700, 100, 100000, 50000, 50, 0, 9000, 800],
        [1000, 300, 1000, 100, 100, 50, 8000, 200, 500, 100, 700, 100, 100000, 50000, 50, 1, 9000, 1200],
        [1000, 300, 1000, 100, 100, 50, 8000, 200, 500, 100, 700, 100, 100000, 50000, 50, 1, 9000, 400],
        [1000, 300, 400, 200, 200, 50, 9500, 50, 500, 100, 700, 100, 100000, 100000, 50, 1, 9000, 900],
        [1000, 300, 1000, 100, 100, 50, 8000, 200, 500, 100, 700, 100, 0, 0, 50, 0, 0, 0],
        [1000, 500, 900, 50, 50, 0, 0, 1000, 100, 200, 1000, 300, 500000, 250000, 100, 1, 10000, 950],
        [1000, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 100, 100, 0, 1, 10000, 1000],
        [1000, 1000, 500, 100, 100, 100, 5000, 100, 300, 200, 1500, 500, 1000000, 800000, 200, 1, 6000, 900],
    ]
    ret_ok = 0
    for r in ret_cases:
        res = run_elf("yield-retention", *r)
        assert res.returncode == 0
        exp = " ".join(map(str, ref_retention(r)))
        assert res.stdout.strip() == exp, f"ret mismatch got={res.stdout.strip()} exp={exp}"
        ret_ok += 1

    # 4. yield-policy (deploy 6 + apr 6 + settle 6 + borrow 6 = 24 cases)
    dep_cases = [
        (10000, 0, 0, 0, 1000),
        (10000, 500, 600, 400, 1000),
        (10000, 5000, 5000, 5000, 1000),
        (10001, 0, 0, 0, 1),
        (0, 0, 0, 0, 10000),
        (500000, 1000, 2000, 3000, 500),
    ]
    dep_ok = 0
    for liab, p, s, o, fbp in dep_cases:
        res = run_elf("yield-deploy", liab, p, s, o, fbp)
        assert res.returncode == 0
        fr = (liab * fbp + 9999) // 10000
        exp = liab - min(liab, max(fr, p + s + o))
        assert res.stdout.strip() == str(exp)
        dep_ok += 1

    apr_cases = [
        (300, 100, 50, 50, 600, 1000, 100, 100),
        (300, 100, 50, 50, 400, 1000, 100, 100),
        (300, 100, 50, 50, 600, 500, 150, 100),
        (300, 100, 50, 50, 600, 100, 150, 100),
        (0, 0, 0, 0, 0, 0, 0, 0),
        (500, 200, 100, 100, 800, 1200, 100, 100),
    ]
    apr_ok = 0
    for r in apr_cases:
        res = run_elf("yield-apr", *r)
        assert res.returncode == 0
        comp = sum(r[:4])
        after = max(0, r[5] - r[6] - r[7])
        exp = min(comp, min(r[4], after))
        assert res.stdout.strip() == str(exp)
        apr_ok += 1

    settle_cases = [
        (10000, 5000, 1000, 500, 1000, 1000),
        (10000, 9000, 1000, 500, 1000, 1000),
        (10000, 9000, 200, 500, 1000, 1000),
        (10000, 0, 1000, 1000, 500, 500),
        (0, 500, 1000, 300, 1000, 1000),
        (50000, 40000, 5000, 2000, 2000, 3000),
    ]
    set_ok = 0
    for real, tgt, sa, sl, rs, ps in settle_cases:
        res = run_elf("yield-settle", real, tgt, sa, sl, rs, ps)
        assert res.returncode == 0
        rr = (real * rs) // 10000
        mp = (real * ps) // 10000
        oc = real - rr - mp
        ou = min(tgt, oc)
        dr = min(tgt - ou, min(sa, sl))
        exp = f"{ou + dr} {real - rr - ou}"
        assert res.stdout.strip() == exp
        set_ok += 1

    borrow_cases = [
        (0, 8000, 200, 400, 6000, 10000),
        (4000, 8000, 200, 400, 6000, 10000),
        (8000, 8000, 200, 400, 6000, 10000),
        (9000, 8000, 200, 400, 6000, 10000),
        (10000, 8000, 200, 400, 6000, 5000),
        (5000, 5000, 100, 500, 2000, 1000),
    ]
    bor_ok = 0
    for u, o, b, bef, aft, mx in borrow_cases:
        res = run_elf("yield-borrow", u, o, b, bef, aft, mx)
        assert res.returncode == 0
        raw = b + (bef * u) // o if u <= o else b + bef + (aft * (u - o)) // (10000 - o)
        assert res.stdout.strip() == str(min(raw, mx))
        bor_ok += 1

    # 5. Adversarial / fail-closed (6 cases)
    adv_cmds = [
        [],
        ["unknown-cmd"],
        ["yield-deploy", -1, 0, 0, 0, 0],
        ["yield-settle", 100, 50, 0, 0, 6000, 5000],
        ["yield-borrow", 100, 0, 100, 100, 100, 1000],
        ["yield-retention", 0],
    ]
    adv_ok = 0
    for ac in adv_cmds:
        res = run_elf(*ac)
        assert res.returncode != 0, f"adv should fail: {ac}"
        adv_ok += 1

    total = tz_ok + sc_ok + ret_ok + dep_ok + apr_ok + set_ok + bor_ok + adv_ok
    print(f"TZ_CHECK={tz_ok}/{len(tz_cases)} PASS")
    print(f"SCHED_EVAL={sc_ok}/{len(sched_cases)} PASS")
    print(f"YIELD_RETENTION={ret_ok}/{len(ret_cases)} PASS")
    print(f"YIELD_DEPLOY={dep_ok}/{len(dep_cases)} PASS")
    print(f"YIELD_APR={apr_ok}/{len(apr_cases)} PASS")
    print(f"YIELD_SETTLE={set_ok}/{len(settle_cases)} PASS")
    print(f"YIELD_BORROW={bor_ok}/{len(borrow_cases)} PASS")
    print(f"ADVERSARIAL={adv_ok}/{len(adv_cmds)} PASS")
    print(f"TOTAL={total}/{total} PASS")


if __name__ == "__main__":
    main()
