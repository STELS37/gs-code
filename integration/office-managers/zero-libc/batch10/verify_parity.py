#!/usr/bin/env python3
"""Differential parity & negative fail-closed test suite for om_batch10_policy_gate.elf."""

import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "om_batch10_policy_gate.elf")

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
    "tender_check_price_code",
    "tender_validate_send_code",
    "tender_expiry_code",
    "price_guard_buy_offer_mask",
    "price_guard_scope_status",
    "price_guard_scope_floor_x100",
    "price_guard_exposure_x100",
    "hold_reval_candidate",
    "hold_reval_flags",
    "hold_reval_reason_count",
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
    rc, out, _ = run_elf_raw(["tender_expiry_code"], raw)
    check(label + "_rc", rc, 0)
    check(label + "_val", struct.unpack("<q", out)[0], -1)

# 3. Module 1: tender-offer-authority
ok_price = [1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 150000, 150000]
check("toa_price_ok_v1", run_elf("tender_check_price_code", ok_price), 0)

# V2 grid ±0.01 RUB/t tolerance
g_ok = list(ok_price); g_ok[7] = 1; g_ok[12] = 150001
check("toa_price_ok_grid_plus1", run_elf("tender_check_price_code", g_ok), 0)
g_bad = list(ok_price); g_bad[7] = 1; g_bad[12] = 150002
check("toa_price_drift_grid_plus2", run_elf("tender_check_price_code", g_bad), 9)
v1_bad = list(ok_price); v1_bad[12] = 150001
check("toa_price_drift_v1_plus1", run_elf("tender_check_price_code", v1_bad), 9)

# Priority order of error codes 1..8
for label, mut, exp in [
    ("purpose_0", (0, 0), 1),
    ("invalidated_1", (1, 1), 1),
    ("mode_road_0", (2, 0), 1),
    ("state_boot_0", (3, 0), 1),
    ("mgr_0", (4, 0), 2),
    ("proof_0", (5, 0), 3),
    ("opp_0", (6, 0), 4),
    ("grid_unit_2", (7, 1, 8, 2), 5),
    ("v1_unit_0", (8, 0), 6),
    ("exp_rate_0", (11, 0), 8),
    ("exp_rate_hi", (11, 1000000001), 8),
    ("curr_0", (9, 0), 7),
    ("tax_0", (10, 0), 7),
    ("sup_rate_0", (12, 0), 8),
    ("bad_bool", (0, 2), -1),
    ("bad_unit", (8, 3), -1),
]:
    v = list(ok_price)
    for k in range(0, len(mut), 2):
        v[mut[k]] = mut[k + 1]
    check(f"toa_price_{label}", run_elf("tender_check_price_code", v), exp)

ok_send = [0, 1, 1, 1, 1, 1, 1, 1, 1, 0]
check("toa_send_ok", run_elf("tender_validate_send_code", ok_send), 0)
for idx, exp in [(1, 10), (2, 11), (3, 12), (4, 13), (5, 14), (6, 15), (7, 16), (8, 17)]:
    v = list(ok_send); v[idx] = 0
    check(f"toa_send_flip_{idx}", run_elf("tender_validate_send_code", v), exp)
for ov, exp in [(1, 18), (2, 19), (3, -1)]:
    v = list(ok_send); v[9] = ov
    check(f"toa_send_ov_{ov}", run_elf("tender_validate_send_code", v), exp)
for pc in range(1, 10):
    v = list(ok_send); v[0] = pc
    check(f"toa_send_prop_{pc}", run_elf("tender_validate_send_code", v), pc)
check("toa_send_bad_pc", run_elf("tender_validate_send_code", [10] + ok_send[1:]), -1)

for args, exp in [
    ([20261225, 20261225, 20261225], 0),
    ([20261224, 20261225, 20261231], 0),
    ([20261226, 20261225, 20261231], 1),
    ([20261224, 20261225, 20261224], 2),
    ([19991231, 20261225, 20261231], -1),
    ([20261301, 20261225, 20261231], -1),
    ([20261200, 20261225, 20261231], -1),
    ([20261225, 20261232, 20261231], -1),
]:
    check(f"toa_expiry_{args}", run_elf("tender_expiry_code", args), exp)

# 4. Module 2: tender-price-guard
ok_buy = [100000, 1, 1, 1, 1, 0, 1, 1, -60, 1, 3600, 15, 15]
check("tpg_buy_ok", run_elf("price_guard_buy_offer_mask", ok_buy), 0)
for label, idx, val, exp in [
    ("amt_0", 0, 0, 1),
    ("amt_hi", 0, 2000000001, 1),
    ("curr", 1, 2, 2),
    ("unit", 2, 0, 4),
    ("tax", 3, 2, 8),
    ("kind_0", 4, 0, 16),
    ("kind_2", 4, 2, 32),
    ("from_prefix", 5, 1, 32),
    ("kind_3", 4, 3, 64),
    ("kind_4", 4, 4, 128),
    ("src_ref", 6, 0, 256),
    ("obs_bad", 7, 0, 512),
    ("obs_future", 8, 1, 512 | 2048),  # observed > 0 and valid_until(3600) OK, wait valid_until < obs? 3600 < 1 is False -> 512
]:
    v = list(ok_buy); v[idx] = val
    actual_exp = 512 if label == "obs_future" else exp
    check(f"tpg_buy_{label}", run_elf("price_guard_buy_offer_mask", v), actual_exp)

v_val_bad = list(ok_buy); v_val_bad[10] = -100
check("tpg_buy_valid_past_before_obs", run_elf("price_guard_buy_offer_mask", v_val_bad), 1024 | 2048)
v_req_inc = list(ok_buy); v_req_inc[11] = 7; v_req_inc[12] = 0
check("tpg_buy_req_incomplete_suppresses_b13", run_elf("price_guard_buy_offer_mask", v_req_inc), 4096)
v_scope_mm = list(ok_buy); v_scope_mm[12] = 14
check("tpg_buy_scope_mismatch", run_elf("price_guard_buy_offer_mask", v_scope_mm), 8192)
check("tpg_buy_all_bits", run_elf("price_guard_buy_offer_mask", [0, 0, 0, 0, 0, 1, 0, 0, 1, 0, -1, 0, 0]), 1 | 2 | 4 | 8 | 16 | 32 | 256 | 512 | 1024 | 4096)

check("tpg_scope_status_ok", run_elf("price_guard_scope_status", [50000, 0, 0, 0, 0, 0, 0]), 0)
for idx in range(1, 6):
    v = [50000, 0, 0, 0, 0, 0, 0]; v[idx] = 1
    check(f"tpg_scope_status_unver_{idx}", run_elf("price_guard_scope_status", v), 1)
check("tpg_scope_status_err", run_elf("price_guard_scope_status", [50000, 1, 0, 0, 0, 0, 1]), 2)
check("tpg_scope_status_bad_base", run_elf("price_guard_scope_status", [0, 0, 0, 0, 0, 0, 0]), -1)
check("tpg_scope_status_bad_ec", run_elf("price_guard_scope_status", [50000, 0, 0, 0, 0, 0, -1]), -1)

check("tpg_floor_ok", run_elf("price_guard_scope_floor_x100", [1000, 900, 1200, 1100, 1050, 0]), 1200)
check("tpg_floor_base_wins", run_elf("price_guard_scope_floor_x100", [1500, 900, 1200, 1100, 1050, 0]), 1500)
check("tpg_floor_cap", run_elf("price_guard_scope_floor_x100", [1000, 2100000000, 1200, 1100, 1050, 0]), 2000000000)
check("tpg_floor_err", run_elf("price_guard_scope_floor_x100", [1000, 1200, 1200, 1200, 1200, 1]), -1)
check("tpg_floor_bad_base", run_elf("price_guard_scope_floor_x100", [0, 1200, 1200, 1200, 1200, 0]), -1)

check("tpg_exp_ok", run_elf("price_guard_exposure_x100", [1000, 900, 1200, 1100, 1050, 0]), 200)
check("tpg_exp_zero", run_elf("price_guard_exposure_x100", [1500, 900, 1200, 1100, 1050, 0]), 0)
check("tpg_exp_err", run_elf("price_guard_exposure_x100", [1000, 1200, 1200, 1200, 1200, 1]), -1)

# 5. Module 3: commercial-hold-revalidation
def py_hold_flags(ch, hold, rk, cp, pm, lok, lamb, luz, esm, pok, rat):
    sr = (esm == 2 and ch == 0 and rk == 2 and lok == 1 and lamb == 1)
    f = 0
    c = 0
    for cond, bit in [
        (hold == 0, 1),
        (rk == 0, 2),
        (esm != 0 and not sr, 4),
        (rk == 2 and not sr and luz == 0, 8),
        (rk == 2 and ch == 0 and rat == 0, 16),
        (rk == 2 and ch == 2, 32),
        (cp == 0, 64),
        (pm == 0, 128),
        (lok == 0, 256),
        (lok == 1 and lamb == 1 and not sr, 512),
        (pok == 0, 1024),
        (ch == 2, 2048),
        (ch == 1 and rat == 0, 4096),
    ]:
        if cond:
            f += bit
            c += 1
    return f, c, (1 if f == 0 else 0)

# Sweep representative matrix across all 3 channels, 3 reason kinds, 3 email scope modes
cnt = 0
for ch in (0, 1, 2):
    for hold in (0, 1):
        for rk in (0, 1, 2):
            for esm in (0, 1, 2):
                for lok in (0, 1):
                    for lamb in (0, 1):
                        for luz in (0, 1):
                            for rat in (0, 1):
                                if cnt % 7 == 0:
                                    args = [ch, hold, rk, 1, 1, lok, lamb, luz, esm, 1, rat]
                                    ef, ec, ecand = py_hold_flags(*args)
                                    check(f"hold_f_{cnt}", run_elf("hold_reval_flags", args), ef)
                                    check(f"hold_c_{cnt}", run_elf("hold_reval_reason_count", args), ec)
                                    check(f"hold_k_{cnt}", run_elf("hold_reval_candidate", args), ecand)
                                cnt += 1

# Exact all-clear email scope-ready case
sc_ok = [0, 1, 2, 1, 1, 1, 1, 0, 2, 1, 1]
check("hold_scope_ready_cand", run_elf("hold_reval_candidate", sc_ok), 1)
check("hold_scope_ready_flags", run_elf("hold_reval_flags", sc_ok), 0)
check("hold_scope_ready_count", run_elf("hold_reval_reason_count", sc_ok), 0)

# Invalid enum/bool fail-closed
check("hold_bad_ch", run_elf("hold_reval_candidate", [3, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1]), -1)
check("hold_bad_esm", run_elf("hold_reval_flags", [0, 1, 1, 1, 1, 1, 0, 1, 3, 1, 1]), -1)
check("hold_bad_bool", run_elf("hold_reval_reason_count", [0, 2, 1, 1, 1, 1, 0, 1, 0, 1, 1]), -1)

print(f"PARITY_SUMMARY PASS={PASS} FAIL={FAIL}")
sys.exit(0 if FAIL == 0 else 1)
