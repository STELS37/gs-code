#!/usr/bin/env python3
"""Differential parity verifier for batch34 (verify-asset-network.mjs)."""
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_asset_network.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def wallet_legacy_chain(asset_id, chain):
    if asset_id == "GUSD":
        return None
    return chain if (chain and chain.strip("\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff")) else None

def is_internal_gusd(asset_id, chain):
    return asset_id == "GUSD" and wallet_legacy_chain(asset_id, chain) is None

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr

    asset_ids = ["GUSD", "GCN", "USDT", "BTC", "gusd", "", "GUSD "]
    chains = [None, "", " ", "\t\r\n", "\u00a0\u2000\u3000\ufeff", "sol", " eth ", "ton", "btc"]
    checked = 0
    for aid in asset_ids:
        for ch in chains:
            if ch is None:
                r1 = run("--legacy-chain-null", aid)
                r2 = run("--is-internal-gusd-null", aid)
            else:
                r1 = run("--legacy-chain", aid, ch)
                r2 = run("--is-internal-gusd", aid, ch)
            assert r1.returncode == 0 and r2.returncode == 0
            exp1 = wallet_legacy_chain(aid, ch)
            exp1_s = "NULL" if exp1 is None else exp1
            assert r1.stdout[:-1] == exp1_s, (aid, ch, r1.stdout, exp1_s)
            exp2_s = "1" if is_internal_gusd(aid, ch) else "0"
            assert r2.stdout.strip() == exp2_s, (aid, ch, r2.stdout, exp2_s)
            checked += 2

    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--legacy-chain", "GCN").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
