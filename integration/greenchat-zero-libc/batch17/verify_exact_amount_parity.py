#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for gs_greenchat_exact_amount.elf."""
import json
import os
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_greenchat_exact_amount.elf")


def run_elf(args):
    return subprocess.run([ELF] + args, text=True, capture_output=True, env={}, timeout=10)


def main():
    passed = 0
    total = 0

    def check(cond, msg):
        nonlocal passed, total
        total += 1
        if not cond:
            print(f"FAIL: {msg}", file=sys.stderr)
            sys.exit(1)
        passed += 1

    # 1. --selftest
    r = run_elf(["--selftest"])
    check(r.returncode == 0 and json.loads(r.stdout) == {"ok": True, "selftest": 6}, f"selftest: {r.stdout}")

    # 2. parse-units
    for s, exp_st, exp_val, exp_rc in [
        ("0", 1, "0", 0),
        ("1", 1, "1", 0),
        ("123456789012345678901234567890", 1, "123456789012345678901234567890", 0),
        ("-42", 1, "-42", 0),
        ("-0", 11, "", 1),
        ("01", 11, "", 1),
        ("+5", 11, "", 1),
        ("12.3", 11, "", 1),
        ("", 11, "", 1),
        ("abc", 11, "", 1),
    ]:
        r = run_elf(["--parse-units", s])
        got = json.loads(r.stdout)
        check(r.returncode == exp_rc and got == {"status": exp_st, "value": exp_val}, f"parse-units {s!r}: {got}")

    # 3. parse-decimal
    for s, sc, exp_st, exp_val, exp_rc in [
        ("0", "6", 1, "0", 0),
        ("0.000", "6", 1, "0", 0),
        ("12.34", "6", 1, "12340000", 0),
        ("0.005", "6", 1, "5000", 0),
        ("-1.5", "2", 1, "-150", 0),
        ("100", "0", 1, "100", 0),
        ("-0.00", "2", 15, "", 1),
        ("1.234", "2", 14, "", 1),
        ("01.2", "2", 13, "", 1),
        (".5", "2", 13, "", 1),
        ("5.", "2", 13, "", 1),
        ("1.2", "256", 10, "", 1),
    ]:
        r = run_elf(["--parse-decimal", s, sc])
        got = json.loads(r.stdout)
        check(r.returncode == exp_rc and got == {"status": exp_st, "value": exp_val}, f"parse-decimal {s!r}/{sc}: {got}")

    # 4. format-decimal
    for s, sc, exp_st, exp_val, exp_rc in [
        ("0", "6", 1, "0", 0),
        ("12340000", "6", 1, "12.34", 0),
        ("5000", "6", 1, "0.005", 0),
        ("1000000", "6", 1, "1", 0),
        ("-150", "2", 1, "-1.5", 0),
        ("-5", "4", 1, "-0.0005", 0),
        ("42", "0", 1, "42", 0),
        ("42", "256", 10, "", 1),
        ("042", "2", 11, "", 1),
    ]:
        r = run_elf(["--format-decimal", s, sc])
        got = json.loads(r.stdout)
        check(r.returncode == exp_rc and got == {"status": exp_st, "value": exp_val}, f"format-decimal {s!r}/{sc}: {got}")

    # 5. rescale
    for s, fs, ts, exp_st, exp_val, exp_rc in [
        ("0", "2", "6", 1, "0", 0),
        ("0", "6", "2", 1, "0", 0),
        ("123", "2", "2", 1, "123", 0),
        ("123", "2", "5", 1, "123000", 0),
        ("-7", "0", "4", 1, "-70000", 0),
        ("123000", "5", "2", 1, "123", 0),
        ("123001", "5", "2", 16, "", 1),
        ("100", "5", "2", 16, "", 1),
        ("100", "256", "2", 10, "", 1),
    ]:
        r = run_elf(["--rescale", s, fs, ts])
        got = json.loads(r.stdout)
        check(r.returncode == exp_rc and got == {"status": exp_st, "value": exp_val}, f"rescale {s!r}: {got}")

    # 6. assert-i64
    for s, exp_st, exp_val, exp_rc in [
        ("0", 1, "0", 0),
        ("9223372036854775807", 1, "9223372036854775807", 0),
        ("9223372036854775808", 17, "", 1),
        ("-9223372036854775808", 1, "-9223372036854775808", 0),
        ("-9223372036854775809", 17, "", 1),
        ("99999999999999999999", 17, "", 1),
    ]:
        r = run_elf(["--assert-i64", s])
        got = json.loads(r.stdout)
        check(r.returncode == exp_rc and got == {"status": exp_st, "value": exp_val}, f"assert-i64 {s!r}: {got}")

    # 7. notional differential parity vs Python arbitrary-precision integers
    notional_cases = [
        ("150000000", "60000000000000", 8),
        ("1", "1", 8),
        ("0", "999999999999", 8),
        ("123456789012345678901234", "98765432109876543210", 18),
        ("1000000000000000000", "2500000000", 18),
    ]
    for a, b, sc in notional_cases:
        exp = str((int(a) * int(b)) // (10 ** sc))
        r = run_elf(["--notional", a, b, str(sc)])
        got = json.loads(r.stdout)
        check(r.returncode == 0 and got == {"status": 1, "value": exp}, f"notional {a}*{b}/10^{sc}: {got} exp={exp}")

    # Negative notional & CLI checks
    for args, exp_st in [
        (["--notional", "-1", "100", "2"], 18),
        (["--notional", "100", "-1", "2"], 18),
        (["--notional", "abc", "100", "2"], 18),
        (["--notional", "100", "100", "256"], 10),
        ([], 11),
        (["--unknown"], 11),
    ]:
        r = run_elf(args)
        got = json.loads(r.stdout)
        check(r.returncode == 1 and got["status"] == exp_st, f"neg {args}: {got}")

    print(f"GREENCHAT_EXACT_AMOUNT_PARITY_PASS={passed}/{total}")


if __name__ == "__main__":
    main()
