#!/usr/bin/env python3
import hashlib
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_yield_margin_retention.elf")


def run(*args):
    p = subprocess.run([ELF, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip()


def py_eval(req):
    (as_of, mkt, pool_bp, risk_bp, margin_bp, min_prem, min_ret, max_short, max_age,
     prem_bp, adv_bp, max_loy, aum, twap, vip_bp, has_fc, fc_ret, fc_as_of) = req
    if not (0 <= as_of <= 100000000 and 1 <= max_age <= 100000000 and 0 <= has_fc <= 1 and 0 <= fc_ret <= 10000):
        return -1, -1, -1, -1
    retained = 0 if (has_fc != 1 or fc_as_of > as_of or as_of - fc_as_of > max_age) else (aum * fc_ret) // 10000
    ratio = 0 if aum <= 0 else min(10000, (twap * 10000) // aum)
    loyalty = (max_loy * ratio) // 10000
    competitive = mkt + prem_bp + vip_bp + loyalty
    after_charges = max(0, pool_bp - risk_bp - margin_bp)
    affordable = min(adv_bp, after_charges)
    published = min(competitive, affordable)
    shortfall = max(0, competitive - published)
    pool_yield = (retained * pool_bp) // 10000
    user_reward = (retained * published) // 10000
    risk_charge = (retained * risk_bp) // 10000
    min_margin = (retained * margin_bp) // 10000
    residual = max(0, pool_yield - user_reward - risk_charge)
    port_ret_bp = 10000 if aum == 0 else (retained * 10000) // aum
    w_shortfall = 0 if retained == 0 else shortfall
    mask = 0
    if prem_bp < min_prem: mask |= 1
    if has_fc == 0 and aum > 0: mask |= 2
    if has_fc == 1 and fc_as_of > as_of: mask |= 4
    if has_fc == 1 and fc_as_of <= as_of and as_of - fc_as_of > max_age: mask |= 8
    if retained > 0 and residual < min_margin: mask |= 16
    if port_ret_bp < min_ret: mask |= 32
    if w_shortfall > max_short: mask |= 64
    if aum == 0: mask |= 128
    return residual, mask, published, shortfall


def main():
    p_ok = 0
    rc, out = run("--selftest")
    assert rc == 0 and out == "SELFTEST_OK=2/2", (rc, out)
    p_ok += 1

    base = [1000, 400, 1000, 100, 100, 100, 8000, 50, 300, 200, 900, 100, 100000, 50000, 50, 1, 9000, 900]
    cases = [
        list(base),
        [1000, 400, 1000, 100, 100, 300, 8000, 50, 300, 200, 900, 100, 100000, 50000, 50, 1, 9000, 900],  # b0
        [1000, 400, 1000, 100, 100, 100, 8000, 50, 300, 200, 900, 100, 100000, 50000, 50, 0, 9000, 900],  # b1+b5
        [1000, 400, 1000, 100, 100, 100, 8000, 50, 300, 200, 900, 100, 100000, 50000, 50, 1, 9000, 1500], # b2+b5
        [1000, 400, 1000, 100, 100, 100, 8000, 50, 300, 200, 900, 100, 100000, 50000, 50, 1, 9000, 500],  # b3+b5
        [1000, 400, 1000, 100, 100, 100, 8000, 50, 300, 200, 500, 100, 100000, 50000, 50, 1, 9000, 900],  # b6
        [1000, 400, 1000, 100, 100, 100, 8000, 50, 300, 200, 900, 100, 0, 0, 50, 0, 0, 0],                 # b7
    ]
    for req in cases:
        exp = ",".join(str(x) for x in py_eval(req))
        rc, out = run("eval", *(str(x) for x in req))
        assert rc == 0 and out == exp, (req, rc, out, exp)
        p_ok += 1

    neg_ok = 0
    bad = list(base); bad[8] = 0
    for args, erc in [
        ([], 2),
        (["bogus"], 2),
        (["eval", "1", "2"], 2),
        (["eval", *(str(x) for x in bad)], 1),
    ]:
        rc, _ = run(*args)
        assert rc == erc, (args, rc, erc)
        neg_ok += 1

    files = ["build.sh", "gs_greenchat_yield_margin_retention.c", "gs_greenchat_yield_margin_retention.elf", "verify_yield_margin_retention_parity.py"]
    lines = [f"{hashlib.sha256(open(os.path.join(DIR, fn), 'rb').read()).hexdigest()}  {fn}\n" for fn in files]
    open(os.path.join(DIR, "SHA256SUMS"), "w").writelines(lines)
    chk = subprocess.run(["sha256sum", "-c", "SHA256SUMS"], cwd=DIR, capture_output=True, text=True)
    assert chk.returncode == 0, chk.stdout + chk.stderr

    ph = subprocess.run(["readelf", "-l", ELF], capture_output=True, text=True).stdout
    sh = subprocess.run(["readelf", "-S", ELF], capture_output=True, text=True).stdout
    dyn = subprocess.run(["readelf", "-d", ELF], capture_output=True, text=True).stdout
    interp = ph.count("INTERP")
    dyn_sec = sh.count("DYNAMIC")
    needed = dyn.count("NEEDED")
    assert interp == 0 and dyn_sec == 0 and needed == 0
    sz = os.path.getsize(ELF)
    print(f"YIELD_MARGIN size={sz} PARITY_OK={p_ok} NEG_OK={neg_ok} SHA256SUMS={len(files)}/{len(files)} INTERP={interp} DYN_SEC={dyn_sec} NEEDED={needed}")


if __name__ == "__main__":
    sys.exit(main())
