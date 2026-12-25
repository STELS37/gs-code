#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for zero_rewrite_settlement_verifier.elf."""

import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(HERE, "zero_rewrite_settlement_verifier.elf")


def run_cli(*args):
    p = subprocess.run([BIN, *args], capture_output=True, env={}, timeout=10)
    out = p.stdout.decode("utf-8", errors="replace").strip()
    return p.returncode, json.loads(out)


def main():
    rc, st = run_cli("--self-test")
    assert rc == 0 and st["status"] == "ok" and st["cases_passed"] == 29 and st["ood_rejected"] == 12, (rc, st)
    print("SELF_TEST=29_IN_12_OOD PASS")

    # CLI differential parity spot checks covering all 6 functions
    checks = [
        (["py_wallet_payout_net", "1500000", "200000", "500000"], 0, "ok", 1000000),
        (["py_wallet_payout_net", "2000001", "500000", "500000"], 3, "rejected", None),
        (["py_risk_delta", "5000", "2000", "500"], 0, "ok", 2500),
        (["py_risk_delta", "-1", "0", "0"], 3, "rejected", None),
        (["py_tiered_withdrawal", "0", "1200000"], 0, "ok", 500000),
        (["py_tiered_withdrawal", "1", "5000001"], 3, "rejected", None),
        (["ts_escrow_seller_payout", "10000000", "4000000", "2000000"], 0, "ok", 8000000),
        (["ts_escrow_seller_payout", "100", "200", "0"], 3, "rejected", None),
        (["ts_fee_schedule", "500", "1"], 0, "ok", 50),
        (["ts_fee_schedule", "-1", "0"], 3, "rejected", None),
        (["ts_net_balance", "1000", "250", "1"], 0, "ok", 850),
        (["ts_net_balance", "100000001", "0", "1"], 3, "rejected", None),
    ]
    for args, exp_rc, exp_status, exp_val in checks:
        rc, res = run_cli(*args)
        assert rc == exp_rc and res["status"] == exp_status, (args, rc, res)
        if exp_val is not None:
            assert res["result"] == exp_val, (args, res, exp_val)
    print(f"CLI_PARITY={len(checks)}/{len(checks)} PASS")

    # Negative fail-closed tests
    neg = [
        ([], 2),
        (["unknown_fn"], 2),
        (["py_risk_delta", "1", "2"], 2),
        (["ts_fee_schedule", "notanint", "0"], 2),
        (["py_tiered_withdrawal", "2", "100"], 3),
    ]
    for args, exp_rc in neg:
        rc, _ = run_cli(*args)
        assert rc == exp_rc, (args, rc, exp_rc)
    print(f"ADVERSARIAL={len(neg)}/{len(neg)} PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
