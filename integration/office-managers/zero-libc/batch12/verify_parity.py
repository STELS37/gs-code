#!/usr/bin/env python3
"""Differential parity & negative fail-closed test suite for om_batch12_policy_gate.elf."""

import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "om_batch12_policy_gate.elf")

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
    "client_price_sourcing_code",
    "job_business_scope_code",
    "execution_order_admission_code",
    "mcm_priority_level",
    "mcm_wip_limit_clamp",
    "mcm_account_action",
    "mcm_case_blocked",
    "mcm_verified_terminal",
    "mcm_cancelled_by_management",
    "mcm_external_control_decision",
    "mcm_compare_queue_blockers",
    "cg_economic_floor_x100",
    "cg_contribution_check",
    "cg_contribution_shortfall_x100",
    "cg_max_execution_basis_x100",
    "cg_protected_floor_x100",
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
    rc, out, _ = run_elf_raw(["mcm_priority_level"], raw)
    check(label + "_rc", rc, 0)
    check(label + "_val", struct.unpack("<q", out)[0], -1)

# 3. Module 1: execution-order-contract
ok_cps = [1, 1, 0, 0, 1, 1, 1, 1, 0, 1, 1]
check("eoc_cps_ok", run_elf("client_price_sourcing_code", ok_cps), 0)
for idx, val, exp in [
    (0, 0, 1), (1, 0, 2), (2, 1, 3), (3, 1, 3), (4, 0, 4),
    (5, 0, 5), (6, 0, 5), (7, 0, 5), (9, 0, 5), (10, 0, 5),
    (5, 2, 5), (5, 3, -1), (0, 2, -1),
]:
    v = list(ok_cps); v[idx] = val
    check(f"eoc_cps_{idx}_{val}", run_elf("client_price_sourcing_code", v), exp)
v_acc = list(ok_cps); v_acc[5] = 2; v_acc[8] = 1
check("eoc_cps_acc_confirmed", run_elf("client_price_sourcing_code", v_acc), 0)

for args, exp in [
    ([1, 0, 0, 0], 0),
    ([0, 1, 1, 5], 1),
    ([0, 1, 0, 0], 2),
    ([0, 0, 0, 0], 1),
    ([0, 0, 0, 2], 2),
    ([0, 0, 0, -1], -1),
]:
    check(f"eoc_scope_{args}", run_elf("job_business_scope_code", args), exp)

ok_eoa = [1, 0, 0, 1, 0, 1, 0, 0]
check("eoc_eoa_ok_cust", run_elf("execution_order_admission_code", ok_eoa), 0)
check("eoc_eoa_ok_owner", run_elf("execution_order_admission_code", [1, 0, 0, 1, 0, 1, 1, 1]), 1)
for idx, val, exp in [
    (0, 0, 2), (1, 1, 3), (2, 1, 4), (3, 0, 5), (3, 2, 5),
    (4, 1, 6), (5, 0, 7), (6, 1, 8), (5, 2, 9), (3, 3, -1),
]:
    v = list(ok_eoa); v[idx] = val
    check(f"eoc_eoa_{idx}_{val}", run_elf("execution_order_admission_code", v), exp)

# 4. Module 2: manager-case-policy
for s, exp in [(-10001, -1), (-1, 0), (0, 1), (50, 0), (99, 0), (100, 1), (199, 1), (200, 2), (299, 2), (300, 3), (10000, 3), (10001, -1)]:
    check(f"mcm_prio_{s}", run_elf("mcm_priority_level", [s]), exp)

for w, exp in [(-1001, -1), (0, 3), (1, 1), (5, 5), (10, 10), (11, 3), (1001, -1)]:
    check(f"mcm_wip_{w}", run_elf("mcm_wip_limit_clamp", [w]), exp)

for ct in range(6):
    for oa in (0, 1):
        for ps in (0, 1):
            exp = 1 if (ct in (1, 2) or (ct == 3 and oa == 1 and ps == 1)) else 0
            check(f"mcm_acct_{ct}{oa}{ps}", run_elf("mcm_account_action", [ct, oa, ps]), exp)
check("mcm_acct_bad", run_elf("mcm_account_action", [6, 0, 0]), -1)

for st in range(9):
    exp_plain = 1 if (st == 1 or 2 <= st <= 6) else 0
    check(f"mcm_blk_{st}_plain", run_elf("mcm_case_blocked", [st, 0, 0, 0]), exp_plain)
    check(f"mcm_blk_{st}_acct", run_elf("mcm_case_blocked", [st, 1, 0, 0]), 1)

for st in range(9):
    for he in (0, 1):
        for hr in (0, 1):
            if st < 2:
                exp = 0
            elif st in (2, 4, 7):
                exp = 1 if he else 0
            else:
                exp = 1 if (he or hr) else 0
            check(f"mcm_vt_{st}{he}{hr}", run_elf("mcm_verified_terminal", [st, he, hr]), exp)

check("mcm_canc_mgmt_yes", run_elf("mcm_cancelled_by_management", [3, 1]), 1)
check("mcm_canc_mgmt_no", run_elf("mcm_cancelled_by_management", [3, 0]), 0)
check("mcm_canc_mgmt_st", run_elf("mcm_cancelled_by_management", [2, 1]), 0)

for args, exp in [
    ([1, 1, 0, 1, 1, 1, 1, 1], 5),
    ([0, 1, 0, 1, 1, 1, 1, 1], 4),
    ([0, 0, 0, 1, 0, 0, 0, 0], 3),
    ([0, 0, 0, 0, 1, 1, 1, 1], 3),
    ([0, 0, 0, 0, 1, 0, 1, 1], 2),
    ([0, 0, 0, 0, 1, 0, 0, 1], 1),
    ([0, 0, 1, 1, 1, 1, 1, 1], 0),
    ([0, 0, 0, 0, 0, 1, 1, 1], 0),
    ([2, 0, 0, 0, 0, 0, 0, 0], -1),
]:
    check(f"mcm_ext_{args}", run_elf("mcm_external_control_decision", args), exp)

for args, exp in [
    ([1, 100, 1000, 1, 0, 300, 500, 1], -1),
    ([0, 100, 1000, 1, 1, 100, 1000, 1], 1),
    ([0, 200, 1000, 1, 0, 100, 1000, 1], -1),
    ([0, 100, 900, 1, 0, 100, 1000, 1], -1),
    ([0, 100, 1000, 1, 0, 100, 1000, 2], -1),
    ([0, 100, 1000, 2, 0, 100, 1000, 2], 0),
    ([2, 100, 1000, 1, 0, 100, 1000, 1], -2),
    ([0, 100, -1, 1, 0, 100, 1000, 1], -2),
]:
    check(f"mcm_cmp_{args}", run_elf("mcm_compare_queue_blockers", args), exp)

# 5. Module 3: commercial-guard
# S_min = (100000 * 11000 + 20000 * 10000) / (10000 - 500 - 1500) = 1300000000 / 8000 = 162500
check("cg_ef_exact", run_elf("cg_economic_floor_x100", [100000, 20000, 1000, 500, 1500]), 162500)
check("cg_ef_bad_qm", run_elf("cg_economic_floor_x100", [100000, 20000, 1000, 5000, 5000]), -1)
check("cg_ef_bad_c", run_elf("cg_economic_floor_x100", [0, 20000, 1000, 500, 1500]), -1)

# Max safe numeric proof: c=1e9, f=1e9, k=9999 -> num = 29,999,000,000,000
check("cg_ef_max_bounds", run_elf("cg_economic_floor_x100", [1000000000, 1000000000, 9999, 0, 0]), 2999900000)

check("cg_cc_allow", run_elf("cg_contribution_check", [162500, 100000, 20000, 1000, 500, 1500]), 0)
check("cg_cc_deny", run_elf("cg_contribution_check", [162499, 100000, 20000, 1000, 500, 1500]), 1)
check("cg_cc_bad", run_elf("cg_contribution_check", [0, 100000, 20000, 1000, 500, 1500]), -1)

check("cg_sf_zero", run_elf("cg_contribution_shortfall_x100", [162500, 100000, 20000, 1000, 500, 1500]), 0)
check("cg_sf_1000", run_elf("cg_contribution_shortfall_x100", [161500, 100000, 20000, 1000, 500, 1500]), 1000)
check("cg_sf_bad", run_elf("cg_contribution_shortfall_x100", [161500, 100000, 20000, 10000, 500, 1500]), -1)

# max_C = (162500 * 8000 - 20000 * 10000) / 11000 = 1100000000 / 11000 = 100000
check("cg_maxc_exact", run_elf("cg_max_execution_basis_x100", [162500, 20000, 1000, 500, 1500]), 100000)
check("cg_maxc_infeas", run_elf("cg_max_execution_basis_x100", [10000, 20000, 1000, 500, 1500]), -2)
check("cg_maxc_bad", run_elf("cg_max_execution_basis_x100", [162500, -1, 1000, 500, 1500]), -1)

check("cg_pf_ef", run_elf("cg_protected_floor_x100", [1000, 0, 99999, 500, 800]), 1000)
check("cg_pf_mf", run_elf("cg_protected_floor_x100", [1000, 1, 2500, 500, 800]), 2500)
check("cg_pf_a1", run_elf("cg_protected_floor_x100", [1000, 1, 2500, 500, 3000]), 3000)
check("cg_pf_bad_mf", run_elf("cg_protected_floor_x100", [1000, 1, 0, 500, 800]), -1)

print(f"PARITY_SUMMARY PASS={PASS} FAIL={FAIL}")
sys.exit(0 if FAIL == 0 else 1)
