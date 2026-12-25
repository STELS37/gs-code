#!/usr/bin/env python3
"""Differential parity verifier for batch33 (verify-green-assets.mjs)."""
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_green_assets.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def oracle(asset_id, kind):
    if asset_id == "GCN":
        return "fixed"
    if asset_id == "GUSD":
        return "expandable"
    if not asset_id.startswith("G"):
        return "external"
    return "expandable" if kind == "gfiat" else "external"

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr

    asset_ids = ["", "G", "GCN", "GUSD", "GEUR", "GRUB", "BTC", "ETH", "USDT", "gcn", "gusd", "G_CUSTOM", "XGCN"]
    kinds = [None, "", "gfiat", "crypto", "fiat", "GFIAT", "gfiat "]
    checked = 0
    for aid in asset_ids:
        for k in kinds:
            ks = k if isinstance(k, str) else ""
            res = run("--mode", aid, ks)
            assert res.returncode == 0, res.stderr
            assert res.stdout.strip() == oracle(aid, k), (aid, k, res.stdout)
            checked += 1

    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--mode", "GCN").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
