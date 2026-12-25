#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for gs_gc_batch2_validators.elf."""

import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(HERE, "gs_gc_batch2_validators.elf")


def run_cli(*args, data=None):
    p = subprocess.run([BIN, *args], input=data, capture_output=True, env={}, timeout=10)
    out = p.stdout.decode("utf-8", errors="replace").strip()
    return p.returncode, json.loads(out)


def main():
    # 1. green_assets.ts issuanceMode (13 * 7 = 91 cases)
    asset_ids = ["", "G", "GCN", "GUSD", "GEUR", "GRUB", "BTC", "ETH", "USDT", "gcn", "gusd", "G_CUSTOM", "XGCN"]
    kinds = ["", "gfiat", "crypto", "fiat", "GFIAT", "gfiat "]
    for aid in asset_ids:
        for k in kinds:
            exp = "fixed" if aid == "GCN" else ("expandable" if aid == "GUSD" else ("expandable" if aid.startswith("G") and k == "gfiat" else "external"))
            rc, res = run_cli("issuance-mode", aid, k)
            assert rc == 0 and res["mode"] == exp, (aid, k, rc, res, exp)
    print(f"ISSUANCE_MODE={len(asset_ids) * len(kinds)}/{len(asset_ids) * len(kinds)} PASS")

    # 2. asset_network.ts walletLegacyChain + isInternalLedgerGusd (7 * 8 = 56 cases)
    n_assets = ["GUSD", "GCN", "USDT", "BTC", "gusd", "", "GUSD "]
    n_chains = ["", " ", "\t\r\n", "\u00a0\u2000\u3000\ufeff", "sol", " eth ", "ton", "btc"]
    for aid in n_assets:
        for ch in n_chains:
            exp_chain = None if (aid == "GUSD" or ch.strip().strip("\ufeff") == "") else ch
            exp_gusd = 1 if aid == "GUSD" else 0
            rc, res = run_cli("legacy-chain", aid, ch)
            assert rc == 0 and res["chain"] == exp_chain and res["internal_gusd"] == exp_gusd, (aid, ch, rc, res, exp_chain)
    print(f"ASSET_NETWORK={len(n_assets) * len(n_chains)}/{len(n_assets) * len(n_chains)} PASS")

    # 3. call_id.ts callIdFromEntropy (16 exhaustive + 2 edge + 5 invalid = 23 cases)
    for block in range(16):
        ent = bytes(block * 16 + i for i in range(16))
        rc, res = run_cli("call-id", data=ent)
        assert rc == 0 and res["id"] == "c" + ent.hex(), (block, rc, res)
    for ent in [b"\x00" * 16, b"\xff" * 16]:
        rc, res = run_cli("call-id", data=ent)
        assert rc == 0 and res["id"] == "c" + ent.hex(), (rc, res)
    for bad_len in [0, 1, 15, 17, 32]:
        rc, res = run_cli("call-id", data=b"\xab" * bad_len)
        assert rc == 3 and res["error"] == "range_error", (bad_len, rc, res)
    print("CALL_ID=23/23 PASS")

    # 4. client_op_id.ts exactClientOperationId (14 inputs * 6 bounds = 84 cases)
    op_inputs = [
        "", " ", "a", "op-123", "op 123", " op-123", "op-123 ",
        "\top-123", "op-123\n", "\u00a0op", "op\u3000", "\ufeffop", "a" * 64, "a" * 65,
    ]
    bounds = [("64", "1"), ("10", "3"), ("0", "1"), ("5", "0"), ("3", "5"), ("1.5", "1")]
    for raw in op_inputs:
        for mx, mn in bounds:
            try:
                mxi = int(mx)
                mni = int(mn)
                valid_bounds = mni >= 1 and mxi >= mni
            except ValueError:
                valid_bounds = False
            rc, res = run_cli("client-op-id", raw, mx, mn)
            if not valid_bounds:
                assert rc == 2 and res["error"] == "invalid_bounds", (raw, mx, mn, rc, res)
            else:
                has_bws = len(raw) > 0 and (raw[0].isspace() or raw[0] == "\ufeff" or raw[-1].isspace() or raw[-1] == "\ufeff")
                exp_ok = 1 if (not has_bws and mni <= len(raw) <= mxi) else 0
                exp_val = raw if exp_ok else None
                assert rc == 0 and res["ok"] == exp_ok and res["value"] == exp_val, (raw, mx, mn, rc, res, exp_ok)
    print(f"CLIENT_OP_ID={len(op_inputs) * len(bounds)}/{len(op_inputs) * len(bounds)} PASS")

    # 5. Adversarial CLI tests
    for args in [(), ("unknown",), ("issuance-mode", "GCN"), ("legacy-chain", "GUSD")]:
        rc, res = run_cli(*args)
        assert rc == 2 and "error" in res, (args, rc, res)
    print("ADVERSARIAL=4/4 PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
