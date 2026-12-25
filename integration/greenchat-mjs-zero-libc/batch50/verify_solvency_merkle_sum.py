#!/usr/bin/env python3
"""Differential parity verifier for batch50 (verify-solvency-merkle-sum.mjs)."""
import hashlib, json, os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_solvency_merkle_sum.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def h(s):
    return hashlib.sha256(s.encode("utf-8")).hexdigest()

def digest(domain, body):
    return h(domain + "\n" + json.dumps(body, separators=(",", ":")))

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=5/5" in r.stdout, r.stdout + r.stderr
    checked = 0
    asset = "GUSD:mainnet/v1"
    # Leaf hashes across huge >128-bit amounts
    for i in range(10):
        lc = h(f"user-{i}")
        amt = str(123456789012345678901234567890 + i * 987654321 + 1)
        exp = digest("GREENCHAT-SOLVENCY-LIABILITY-LEAF-V1", {"version": 1, "asset_id": asset, "leaf_commitment": lc, "amount_nano": amt})
        res = run("--leaf", asset, lc, amt)
        assert res.returncode == 0 and res.stdout.strip() == exp, (i, res.stdout, exp)
        checked += 1
    # Invalid leaf inputs
    for a, lc, amt in [("-bad", h("a"), "1"), (asset, "SHORT", "1"), (asset, h("a"), "0"), (asset, h("a"), "01500")]:
        res = run("--leaf", a, lc, amt)
        assert res.returncode == 0 and res.stdout.strip() == "ERR"
        checked += 1
    # Node combine hashes
    for i in range(5):
        lh, rh = h(f"l-{i}"), h(f"r-{i}")
        ls, rs = str(10**30 + i * 111), str(2 * 10**30 + i * 222)
        exp_h = digest("GREENCHAT-SOLVENCY-LIABILITY-NODE-V1", {"version": 1, "left_hash": lh, "left_sum": ls, "right_hash": rh, "right_sum": rs})
        exp = f"{exp_h}:{int(ls) + int(rs)}"
        res = run("--node", lh, ls, rh, rs)
        assert res.returncode == 0 and res.stdout.strip() == exp, (i, res.stdout, exp)
        checked += 1
    # Unary promotion
    for i in range(4):
        ch = h(f"u-{i}")
        cs = str(10**25 + i)
        exp_h = digest("GREENCHAT-SOLVENCY-LIABILITY-UNARY-V1", {"version": 1, "child_hash": ch, "child_sum": cs})
        res = run("--unary", ch, cs)
        assert res.returncode == 0 and res.stdout.strip() == f"{exp_h}:{cs}"
        checked += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--leaf", "a").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
