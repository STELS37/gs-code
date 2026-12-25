#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for gs_greenchat_http_contracts.elf."""

import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(HERE, "gs_greenchat_http_contracts.elf")
DISPUTE_TS = "/srv/projects/green_chat/server/src/core/dispute_http_errors.ts"


def run_cli(*args):
    p = subprocess.run([BIN, *args], capture_output=True, env={}, timeout=10)
    out = p.stdout.decode("utf-8", errors="replace").strip()
    return p.returncode, json.loads(out)


def main():
    with open(DISPUTE_TS, "r", encoding="utf-8") as f:
        ts = f.read()
    reviewed = re.findall(r'case "([A-Z0-9_]+)": throw new ApiError\("[^"]+", (\d+),', ts)
    assert len(reviewed) == 45, f"expected 45 reviewed cases, got {len(reviewed)}"
    reviewed_map = {k: int(v) for k, v in reviewed}

    def oracle(code):
        if code.startswith("CORRUPT_") or code in ("OUTCOME_REPLAY_MISMATCH", "TRANSACTION_REQUIRED"):
            return 500
        if code.startswith("INVALID_"):
            return 400
        return reviewed_map.get(code, 500)

    probes = [
        "", "CORRUPT_", "CORRUPT_STATE", "CORRUPT_HASH",
        "OUTCOME_REPLAY_MISMATCH", "TRANSACTION_REQUIRED",
        "INVALID_", "INVALID_PAYLOAD", "INVALID_CASE_ID", "INVALID_CORRUPT_X",
        "UNKNOWN_CODE", "case_not_found", "CORRUPT", "INVALID",
        "APPEAL_ALREADY_RECORDED_EXTRA", "STALE_SELECTION_SNAPSHOT_",
        *[k for k, _ in reviewed],
        *[k.lower() for k, _ in reviewed],
    ]
    for code in probes:
        rc, res = run_cli("dispute-status", code)
        exp = oracle(code)
        assert rc == 0 and res["status"] == exp, (code, rc, res, exp)
    print(f"DISPUTE_HTTP={len(probes)}/{len(probes)} PASS")

    money_cases = [
        ("0", 0), ("-1", 0), ("1", 1), ("42", 1),
        ("9007199254740991", 1),
        ("9223372036854775807", 1),
        ("9223372036854775808", 0),
        ("-9223372036854775808", 0),
        ("-9223372036854775809", 0),
        ("notanint", 0), ("1.5", 0), ("", 0),
    ]
    for val, exp in money_cases:
        rc, res = run_cli("is-purchase-money", val)
        assert rc == 0 and res["ok"] == exp, (val, rc, res, exp)
    print(f"MONEY_BOUNDS={len(money_cases)}/{len(money_cases)} PASS")

    rowid_cases = [
        ("-1", 0), ("0", 0), ("1", 1), ("42", 1),
        ("9007199254740991", 1),
        ("9007199254740992", 0),
        ("9223372036854775807", 0),
        ("9223372036854775808", 0),
        ("1.5", 0), ("NaN", 0), ("", 0),
    ]
    for val, exp in rowid_cases:
        rc, res = run_cli("is-safe-rowid", val)
        assert rc == 0 and res["ok"] == exp, (val, rc, res, exp)
    print(f"ROWID_BOUNDS={len(rowid_cases)}/{len(rowid_cases)} PASS")

    # Negative fail-closed tests
    for args in [(), ("dispute-status",), ("unknown-cmd", "x")]:
        rc, res = run_cli(*args)
        assert rc == 2 and "error" in res, (args, rc, res)
    print("ADVERSARIAL=3/3 PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
