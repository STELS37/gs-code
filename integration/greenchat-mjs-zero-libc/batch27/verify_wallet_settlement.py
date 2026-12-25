#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_wallet_settlement.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr
    parity = 0
    for am, mf, mr in [(0,0,0), (1000000,0,0), (1500000,200000,500000), (12000000,6000000,5000000), (10000000,10000000,0), (21000000,10000000,10000000)]:
        r = run("--payout", str(am), str(mf), str(mr))
        assert r.returncode == 0
        net, fee, res = map(int, r.stdout.split())
        assert net + fee + res == am and 0 <= net <= 1000000 and fee >= mf and 0 <= res <= mr
        parity += 1
    assert run("--payout", "2000001", "500000", "500000").returncode == 3; parity += 1
    assert run("--payout", "100", "200", "500").returncode == 3; parity += 1
    for tot, ms, mf in [(0,0,0), (5000000,0,0), (10000000,4000000,2000000), (100000000,95000000,5000000), (60000000,50000000,5000000)]:
        r = run("--escrow", str(tot), str(ms), str(mf))
        assert r.returncode == 0
        sel, ref, fee = map(int, r.stdout.split())
        assert sel + ref + fee == tot and sel >= ms and 0 <= ref <= 5000000 and 0 <= fee <= mf
        parity += 1
    assert run("--escrow", "20000000", "10000000", "1000000").returncode == 3; parity += 1
    for vip, req in [(0,0), (0,500000), (0,1200000), (0,5000000), (1,0), (1,500000), (1,1200000), (1,5000000)]:
        r = run("--tier", str(vip), str(req))
        assert r.returncode == 0
        inst, q = map(int, r.stdout.split())
        assert inst + q == req
        if vip:
            assert 0 <= inst <= 5000000 and 0 <= q <= 1000000
        else:
            assert 0 <= inst <= 500000 and 0 <= q <= 4500000
        parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--payout", "x", "0", "0").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
