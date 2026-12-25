#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for gs_gc_batch3_validators.elf."""

import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(HERE, "gs_gc_batch3_validators.elf")


def run_cli(*args):
    p = subprocess.run([BIN, *args], capture_output=True, env={}, timeout=10)
    out = p.stdout.decode("utf-8", errors="replace").strip()
    return p.returncode, json.loads(out)


def main():
    # 1. privacy-policy.gs default codes (18 cases)
    priv_defaults = [
        ("last_seen", 1), ("profile_photo", 1), ("group_invite", 1),
        ("find_by_name", 1), ("who_can_message", 1), ("calls", 1),
        ("find_by_phone", 2), ("find_by_email", 2), ("birthday", 2),
        ("read_receipts", 4), ("typing_indicator", 4),
        ("forward_privacy", 5), ("incognito_mode", 5),
        ("", 0), ("unknown_key", 0), ("LAST_SEEN", 0), ("who_can_message ", 0), ("", 0),
    ]
    for k, exp in priv_defaults:
        rc, res = run_cli("privacy-default", k)
        assert rc == 0 and res["code"] == exp, (k, rc, res, exp)

    # privacy-effective (14 cases)
    priv_eff = [
        ("last_seen", "", 0, 0),
        ("last_seen", "everyone", 1, 1),
        ("last_seen", "all", 1, 5),
        ("who_can_message", "contacts", 1, 1),
        ("who_can_message", "nobody", 1, 2),
        ("who_can_message", "", 2, 2),
        ("read_receipts", "on", 1, 1),
        ("read_receipts", "off", 1, 1),
        ("read_receipts", "maybe", 1, 3),
        ("typing_indicator", "", 2, 3),
        ("forward_privacy", "off", 1, 1),
        ("forward_privacy", "invalid", 1, 4),
        ("incognito_mode", "", 2, 4),
        ("birthday", "contacts", 1, 1),
    ]
    for k, st, state, exp in priv_eff:
        rc, res = run_cli("privacy-effective", k, st, str(state))
        assert rc == 0 and res["code"] == exp, (k, st, state, rc, res, exp)
    print(f"PRIVACY_POLICY={len(priv_defaults) + len(priv_eff)}/{len(priv_defaults) + len(priv_eff)} PASS")

    # 2. telegram-compat.gs (28 cases matching verify-telegram-compat.mjs)
    tg_cases = [
        ("", 0), ("0", 0), ("00", 0), ("01", 0), ("+1", 0), ("-1", 0),
        (" 1", 0), ("1 ", 0), ("1e3", 0), ("0x10", 0), ("1.0", 0), ("1_000", 0),
        ("abc", 0), ("12a", 0), ("1", 1), ("9", 9), ("10", 10), ("42", 42),
        ("123456789", 123456789), ("9007199254740990", 9007199254740990),
        ("9007199254740991", 9007199254740991), ("9007199254740992", 0),
        ("9007199254740999", 0), ("9999999999999999", 0),
        ("10000000000000000", 0), ("99999999999999999999", 0),
        ("\u0661\u0662\u0663", 0), ("1\n", 0),
    ]
    for s, exp in tg_cases:
        rc, res = run_cli("telegram-id", s)
        assert rc == 0 and res["id"] == exp, (s, rc, res, exp)
    print(f"TELEGRAM_COMPAT={len(tg_cases)}/{len(tg_cases)} PASS")

    # 3. sticker-cutout.gs alpha_blend (25 boundary + sampled cases)
    blend_vals = [0, 1, 127, 128, 255]
    out_of_range = [(-1, 255, 0), (256, 255, 0), (255, -1, 0), (255, 256, 0)]
    checked = 0
    for a in blend_vals:
        for m in blend_vals:
            exp = (a * m * 2 + 255) // 510
            rc, res = run_cli("alpha-blend", str(a), str(m))
            assert rc == 0 and res["alpha"] == exp, (a, m, rc, res, exp)
            checked += 1
    for a, m, exp in out_of_range:
        rc, res = run_cli("alpha-blend", str(a), str(m))
        assert rc == 0 and res["alpha"] == exp, (a, m, rc, res, exp)
        checked += 1
    print(f"STICKER_BLEND={checked}/{checked} PASS")

    # 4. utxo.gs utxo_tx_fee (8 cases)
    utxo_cases = [
        ((1, 2, 10, 68, 31, 10), 10 * (10 + 68 + 62)),
        ((2, 1, 25, 148, 34, 10), 25 * (10 + 296 + 34)),
        ((0, 2, 10, 68, 31, 10), -1),
        ((100001, 2, 10, 68, 31, 10), -1),
        ((1, 0, 10, 68, 31, 10), -1),
        ((1, 2, 0, 68, 31, 10), -1),
        ((1, 2, 10, 0, 31, 10), -1),
        ((1, 2, 10, 68, 31, 10001), -1),
    ]
    for args, exp in utxo_cases:
        rc, res = run_cli("utxo-fee", *[str(x) for x in args])
        assert rc == 0 and res["fee"] == exp, (args, rc, res, exp)
    print(f"UTXO_FEE={len(utxo_cases)}/{len(utxo_cases)} PASS")

    # 5. Adversarial CLI tests
    for args in [(), ("unknown",), ("privacy-effective", "last_seen", "on", "9"), ("utxo-fee", "1", "2")]:
        rc, res = run_cli(*args)
        assert rc == 2 and "error" in res, (args, rc, res)
    print("ADVERSARIAL=4/4 PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
