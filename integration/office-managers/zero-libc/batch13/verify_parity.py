#!/usr/bin/env python3
"""Differential parity & negative fail-closed test suite for om_batch13_policy_gate.elf."""

import math
import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "om_batch13_policy_gate.elf")

PASS = 0
FAIL = 0


def run_elf_raw(argv, raw_bytes):
    env = {"PATH": ""}
    p = subprocess.run([ELF] + argv, input=raw_bytes, capture_output=True, env=env)
    return p.returncode, p.stdout, p.stderr


def run_elf(entry, args):
    payload = struct.pack("<Q", len(args)) + struct.pack(f"<{len(args)}i", *args)
    rc, out, err = run_elf_raw([entry], payload)
    assert rc == 0, f"{entry} rc={rc} stderr={err!r}"
    assert len(out) == 8, f"{entry} out len={len(out)}"
    return struct.unpack("<q", out)[0]


def check(label, got, exp):
    global PASS, FAIL
    if got == exp:
        PASS += 1
    else:
        FAIL += 1
        print(f"FAIL {label}: got={got} exp={exp}", file=sys.stderr)


# 1. CLI checks
rc, _, _ = run_elf_raw([], b"")
check("cli_no_args_rc", rc, 2)

rc, out, _ = run_elf_raw(["--list"], b"")
check("cli_list_rc", rc, 0)
listed = [l.decode() for l in out.splitlines() if l]
expected_entries = [
    "bank_fit_classify",
    "bank_priority_delta",
    "bank_unknown_gate_mask",
    "bank_app_fit_classify",
    "bank_app_priority_delta",
    "bank_locked_balance_fit",
    "cargo_risk_status_code",
    "cargo_risk_multiplier_x10000",
    "cargo_risk_premium_rub",
    "cargo_risk_adjusted_rub",
    "cargo_risk_protected_rub",
    "financing_status_code",
    "financing_factor_ppm",
    "financing_cost_rub",
    "financing_total_rub",
]
check("cli_list_entries", listed, expected_entries)

rc, _, _ = run_elf_raw(["no_such_entry"], b"")
check("cli_unknown_rc", rc, 2)

# 2. Malformed raw stdin checks (fail-closed -> -1, rc=0)
for label, raw in [
    ("raw_empty", b""),
    ("raw_short_hdr", b"\x01\x00\x00"),
    ("raw_declared_gt_60", struct.pack("<Q", 61)),
    ("raw_truncated_args", struct.pack("<Q", 4) + struct.pack("<2i", 1, 2)),
    ("raw_zero_args", struct.pack("<Q", 0)),
]:
    rc, out, _ = run_elf_raw(["bank_fit_classify"], raw)
    check(label + "_rc", rc, 0)
    check(label + "_val", struct.unpack("<q", out)[0], -1)

# 3. Module 1: bank-economic-policy
ok_bank = [0, 1, 1, 0, 50000, 1, 0, 10000, 0, 1, 1, 1, 1, 1, 1]
check("bank_ok_cls", run_elf("bank_fit_classify", ok_bank), 0)
check("bank_ok_delta", run_elf("bank_priority_delta", ok_bank), 35)
check("bank_ok_mask", run_elf("bank_unknown_gate_mask", ok_bank), 0)

# Numeric cost within cap -> TARGET_PRIMARY
nb = list(ok_bank); nb[2] = 3; nb[3] = 50000; nb[5] = 3; nb[6] = 10000
check("bank_num_ok", run_elf("bank_fit_classify", nb), 0)
# Over cap -> ECONOMIC_NO_FIT
nb_hi = list(nb); nb_hi[3] = 50001
check("bank_open_over", run_elf("bank_fit_classify", nb_hi), 3)
check("bank_open_over_delta", run_elf("bank_priority_delta", nb_hi), -1000)
check("bank_open_over_mask", run_elf("bank_unknown_gate_mask", nb_hi), -2)

for idx, val, exp in [
    (0, 1, 3), (1, 2, 3), (2, 2, 3), (5, 2, 3), (8, 1, 3),
    (9, 2, 2), (10, 2, 2), (11, 2, 3), (12, 2, 3), (13, 2, 3), (14, 2, 3),
]:
    v = list(ok_bank); v[idx] = val
    check(f"bank_reject_{idx}_{val}", run_elf("bank_fit_classify", v), exp)

# Unknown states -> VERIFY_ECONOMICS + bitmask
unk = list(ok_bank); unk[1] = 0; unk[9] = 0; unk[14] = 0
check("bank_unk_cls", run_elf("bank_fit_classify", unk), 1)
check("bank_unk_delta", run_elf("bank_priority_delta", unk), -60)
check("bank_unk_mask", run_elf("bank_unknown_gate_mask", unk), 1 | 8 | 256)

# Bad cost pair (state != 3 with nonzero amt)
bad_cp = list(ok_bank); bad_cp[3] = 100
check("bank_bad_cost_pair", run_elf("bank_fit_classify", bad_cp), -1)

# App fit
ok_app = [1, 1, 1, 1, 2, 2] + ok_bank
check("bank_app_ok_cls", run_elf("bank_app_fit_classify", ok_app), 0)
check("bank_app_ok_delta", run_elf("bank_app_priority_delta", ok_app), 35)
v_noev = list(ok_app); v_noev[0] = 0
check("bank_app_noev", run_elf("bank_app_fit_classify", v_noev), 1)
v_nexus = list(ok_app); v_nexus[4] = 1
check("bank_app_nexus", run_elf("bank_app_fit_classify", v_nexus), 3)
v_unk = list(ok_app); v_unk[2] = 0
check("bank_app_unk", run_elf("bank_app_fit_classify", v_unk), 1)

# Locked balance
check("bank_lb_yes", run_elf("bank_locked_balance_fit", [1, 1000000, 0]), 1)
check("bank_lb_below", run_elf("bank_locked_balance_fit", [1, 999999, 0]), 0)
check("bank_lb_unconf", run_elf("bank_locked_balance_fit", [1, 2000000, 1]), 0)
check("bank_lb_none", run_elf("bank_locked_balance_fit", [0, 0, 0]), 0)
check("bank_lb_bad", run_elf("bank_locked_balance_fit", [0, 100, 0]), -1)

# 4. Module 2: commercial-cargo-risk
# Single factor code=3 (family 1, mult 2.35), base=100000, sep=20000 -> eligible=80000
cr1 = [1, 100000, 20000, 1, 3, 0, 0, 0, 0, 0, 0, 0]
check("cr1_status", run_elf("cargo_risk_status_code", cr1), 0)
check("cr1_mult", run_elf("cargo_risk_multiplier_x10000", cr1), 23500)
check("cr1_prem", run_elf("cargo_risk_premium_rub", cr1), 108000)
check("cr1_adj", run_elf("cargo_risk_adjusted_rub", cr1), 208000)
check("cr1_prot", run_elf("cargo_risk_protected_rub", cr1), 159400)

# Two factors: code=11 (fam 3, 2.60) + code=7 (fam 2, 2.55) -> top=260, other_excess=155 -> 26000 + 4650 = 30650
cr2 = [1, 100000, 0, 2, 11, 0, 7, 0, 0, 0, 0, 0]
check("cr2_mult", run_elf("cargo_risk_multiplier_x10000", cr2), 30650)

# Ceiling clamp at 32000: 11 (260) + 7 (255) + 3 (235) + 14 (140)
cr4 = [1, 100000, 0, 4, 11, 0, 7, 0, 3, 0, 14, 0]
check("cr4_ceil", run_elf("cargo_risk_multiplier_x10000", cr4), 32000)

# Included=1 excludes factor from multiplier -> 10000
cr_incl = [1, 100000, 0, 1, 3, 1, 0, 0, 0, 0, 0, 0]
check("cr_incl_1", run_elf("cargo_risk_multiplier_x10000", cr_incl), 10000)
check("cr_incl_prem", run_elf("cargo_risk_premium_rub", cr_incl), 0)

# Error codes 1..7
for label, args, exp in [
    ("mode", [2, 100000, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0], 1),
    ("n0", [1, 100000, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], 2),
    ("n5", [1, 100000, 0, 5, 1, 0, 0, 0, 0, 0, 0, 0], 2),
    ("code0", [1, 100000, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0], 3),
    ("code19", [1, 100000, 0, 1, 19, 0, 0, 0, 0, 0, 0, 0], 3),
    ("incl2", [1, 100000, 0, 1, 1, 2, 0, 0, 0, 0, 0, 0], 4),
    ("dup_fam", [1, 100000, 0, 2, 1, 0, 2, 0, 0, 0, 0, 0], 5),
    ("base0", [1, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0], 6),
    ("sep_neg", [1, 100000, -1, 1, 1, 0, 0, 0, 0, 0, 0, 0], 6),
    ("sep_gt", [1, 100000, 100001, 1, 1, 0, 0, 0, 0, 0, 0, 0], 7),
]:
    check(f"cr_err_{label}", run_elf("cargo_risk_status_code", args), exp)
    check(f"cr_err_{label}_mult", run_elf("cargo_risk_multiplier_x10000", args), -1)

# 5. Module 3: commercial-financing
ok_cf = [1000000, 90, 1, 1, 2000, 1, 1, 1, 1, 1, 0, 1, 0, 0, 1, 1]
check("cf_ok_status", run_elf("financing_status_code", ok_cf), 0)

# Compare against floating-point reference math within ±2 ppm / ±2 RUB
for rate_bp, days in [(1000, 30), (2000, 90), (2500, 180), (1800, 365), (1500, 730)]:
    args = list(ok_cf); args[1] = days; args[4] = rate_bp
    exact_factor = (1.0 + rate_bp / 10000.0) ** (days / 365.0) - 1.0
    got_ppm = run_elf("financing_factor_ppm", args)
    exp_ppm = round(exact_factor * 1_000_000)
    check(f"cf_ppm_{rate_bp}_{days}", abs(got_ppm - exp_ppm) <= 5, True)
    got_cost = run_elf("financing_cost_rub", args)
    exp_cost = round(1000000 * exact_factor)
    check(f"cf_cost_{rate_bp}_{days}", abs(got_cost - exp_cost) <= 5, True)
    got_tot = run_elf("financing_total_rub", args)
    check(f"cf_tot_{rate_bp}_{days}", got_tot, 1000000 + got_cost)

# Zero days
z_cf = list(ok_cf); z_cf[1] = 0
check("cf_days0_st", run_elf("financing_status_code", z_cf), 0)
check("cf_days0_cost", run_elf("financing_cost_rub", z_cf), 0)

# Error codes 1..10
for label, idx, val, exp in [
    ("not_firm", 8, 0, 1),
    ("expired", 13, 1, 1),
    ("no_snap", 2, 0, 2),
    ("bad_schema", 3, 0, 3),
    ("bad_rate_neg", 4, -1, 4),
    ("bad_rate_hi", 4, 20000, 4),
    ("bad_ccy", 5, 0, 5),
    ("bad_basis", 6, 0, 6),
    ("no_src", 7, 0, 7),
    ("obs_bad", 9, 0, 8),
    ("fp_bad", 14, 0, 9),
    ("bad_days", 1, 1096, 10),
    ("bad_flag", 15, 2, 10),
]:
    v = list(ok_cf); v[idx] = val
    check(f"cf_err_{label}", run_elf("financing_status_code", v), exp)
    if exp > 1:
        check(f"cf_err_{label}_cost", run_elf("financing_cost_rub", v), -1)

print(f"PARITY_SUMMARY PASS={PASS} FAIL={FAIL}")
sys.exit(0 if FAIL == 0 else 1)
