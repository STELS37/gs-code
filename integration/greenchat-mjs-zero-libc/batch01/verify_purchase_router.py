#!/usr/bin/env python3
import os, subprocess, sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_purchase_router.elf")

def run_elf(*args):
    return subprocess.run([ELF, *[str(a) for a in args]], env={"PATH": ""}, capture_output=True, text=True)

def implied(recv, min_recv):
    if recv < 1 or min_recv >= recv: return 0
    return ((recv - min_recv) * 10000 + recv - 1) // recv

def compound(i0, i1):
    c0 = max(0, min(10000, i0))
    c1 = max(0, min(10000, i1))
    return 10000 - ((10000 - c0) * (10000 - c1)) // 10000

def main():
    r = run_elf("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=11/11" in r.stdout, r.stdout + r.stderr

    parity = 0
    # implied slippage
    for recv, mr in [(10000, 9950), (1000, 999), (10000, 10000), (10000, 1), (1, 1), (0, 100), (1000000001, 10)]:
        exp = -1 if (recv < 1 or recv > 1000000000 or mr < 1 or mr > 1000000000) else implied(recv, mr)
        r = run_elf("--implied-slippage", recv, mr)
        assert r.returncode == 0 and int(r.stdout.strip()) == exp, (recv, mr, r.stdout, exp)
        parity += 1

    # min declared slippage
    for args, exp in [
        ([1, 10000, 9900, 0, 0], 100),
        ([1, 10000, 10000, 0, 0], 0),
        ([2, 10000, 9900, 10000, 9800], compound(100, 200)),
        ([2, 5000, 4950, 10000, 9950], compound(implied(5000, 4950), implied(10000, 9950))),
        ([3, 10000, 9900, 10000, 9800], -1),
        ([2, 10000, 10001, 10000, 9800], -1),
    ]:
        r = run_elf("--min-declared-slippage", *args)
        assert r.returncode == 0 and int(r.stdout.strip()) == exp, (args, r.stdout, exp)
        parity += 1

    # compare pair
    for args, exp in [
        ([10000, 100, 9950, 100, 9000, 8000, 30, 50, 1, 10000, 200, 9500, 9000, 10, 10, 1], -1),
        ([10000, 50, 9900, 100, 9000, 8000, 30, 50, 1, 9960, 500, 5000, 5000, 90, 90, 2], 1),
        ([10000, 100, 9950, 100, 9000, 8000, 30, 50, 1, 9950, 100, 9000, 8000, 30, 50, 1], 0),
        ([10000, 100, 9950, 100, 9000, 8000, 30, 50, 1, 9950, 100, 9000, 8000, 30, 50, 2], -1),
        ([0, 100, 9950, 100, 9000, 8000, 30, 50, 1, 9950, 100, 9000, 8000, 30, 50, 1], -99),
    ]:
        r = run_elf("--compare-pair", *args)
        assert r.returncode == 0 and int(r.stdout.strip()) == exp, (args, r.stdout, exp)
        parity += 1

    # admit single hop - all 18 return codes (0..17)
    base = [1,1,1, 1,2,1,2, 1000,1000,10000, 100,200, 30,9000,8000,100,50, 120,10, 9900,100,200,8000,7000, 1,1000,10000,9950, 1,1,210,1]
    cases = [
        (base, 0),
        ([0]+base[1:], 1),
        (base[:1]+[0]+base[2:], 2),
        (base[:2]+[9]+base[3:], 3),
        (base[:5]+[9]+base[6:], 4),
        (base[:8]+[999]+base[9:], 5),
        (base[:13]+[10001]+base[14:], 6),
        (base[:11]+[100]+base[12:], 7),
        (base[:11]+[125]+base[12:], 8),
        (base[:24]+[2]+base[25:], 9),
        (base[:20]+[40]+base[21:], 10),
        (base[:21]+[50]+base[22:], 11),
        (base[:22]+[9500]+base[23:], 12),
        (base[:23]+[8500]+base[24:], 13),
        (base[:28]+[0]+base[29:], 14),
        (base[:29]+[0]+base[30:], 15),
        (base[:30]+[125]+base[31:], 16),
        (base[:31]+[0], 17),
    ]
    for vec, exp in cases:
        r = run_elf("--admit-single-hop", *vec)
        assert r.returncode == 0 and int(r.stdout.strip()) == exp, (exp, r.stdout)
        parity += 1

    # negative CLI tests
    neg = 0
    for bad in [[], ["--bogus"], ["--implied-slippage", "abc", "1"], ["--implied-slippage", "10", "20", "30"]]:
        r = run_elf(*bad)
        if bad == ["--implied-slippage", "10", "20", "30"]:
            assert r.returncode == 0  # ignores extra arg, uses first 2
        else:
            assert r.returncode != 0
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
