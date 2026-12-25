#!/usr/bin/env python3
"""Differential parity & negative fail-closed test suite for om_batch11_policy_gate.elf."""

import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "om_batch11_policy_gate.elf")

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
    "capacity_validate_offer_code",
    "capacity_validate_window_code",
    "capacity_check_reservation_code",
    "cd_question_topic_satisfied",
    "cd_prepayment_per_covered_trip_x100",
    "cd_total_trips_from_fleet_plan",
    "cd_total_trips_status",
    "cd_implications_mask",
    "cd_cross_channel_blocks_outbound",
    "counteroffer_policy_enabled",
    "counteroffer_delivery_code",
    "counteroffer_can_proceed",
    "counteroffer_flags",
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
    rc, out, _ = run_elf_raw(["capacity_validate_offer_code"], raw)
    check(label + "_rc", rc, 0)
    check(label + "_val", struct.unpack("<q", out)[0], -1)

# 3. Module 1: client-request-capacity
for args, exp in [
    ([1, 10, 0, 1, 1000, 1], 0),
    ([2, 1, 1, 0, 0, 1], 0),
    ([1, 10, 2, 1, 1000, 1], -1),
    ([1, 10, 0, 1, 1000, 0], -1),
    ([3, 10, 0, 1, 1000, 1], -2),
    ([1, 0, 0, 1, 1000, 1], -3),
    ([1, 1000001, 0, 1, 1000, 1], -7),
    ([2, 2, 1, 0, 0, 1], -4),
    ([2, 1, 0, 0, 0, 1], -5),
    ([1, 10, 0, 1, 0, 1], -6),
]:
    check(f"cap_offer_{args}", run_elf("capacity_validate_offer_code", args), exp)

for args, exp in [
    ([1, 0, 0, 0, 0, 100], 0),
    ([1, 1, 10, 0, 0, 100], -2),
    ([1, 1, 10, 1, 20, 100], 0),
    ([1, 1, 20, 1, 20, 100], -3),
    ([2, 0, 0, 1, 20, 100], -5),
    ([2, 1, 10, 0, 0, 100], -6),
    ([2, 1, 10, 1, 20, 100], 0),
    ([2, 1, 20, 1, 10, 100], -3),
    ([3, 0, 0, 0, 0, 100], -6),
    ([3, 0, 0, 1, 101, 100], 0),
    ([3, 0, 0, 1, 100, 100], -4),
    ([4, 0, 0, 1, 101, 100], -1),
    ([1, 1, -1, 1, 10, 100], -1),
]:
    check(f"cap_win_{args}", run_elf("capacity_validate_window_code", args), exp)

for args, exp in [
    ([0, 10, 3, 4, 0, 0, 0], 3),
    ([5, 1, 0, 1, 1, 15, 1], 0),
    ([-1, 10, 0, 1, 0, 0, 0], -2),
    ([0, 0, 0, 1, 0, 0, 0], -3),
    ([0, 1000001, 0, 1, 0, 0, 0], -8),
    ([0, 2, 0, 1, 1, 0, 1], -4),
    ([0, 1, 0, 1, 1, -1, 1], -5),
    ([0, 1, 0, 1, 1, 0, 0], -6),
    ([0, 10, 8, 3, 0, 0, 0], -7),
    ([0, 10, 0, 1, 2, 0, 0], -1),
]:
    check(f"cap_res_{args}", run_elf("capacity_check_reservation_code", args), exp)

# 4. Module 2: carrier-dialogue-policy
for topic in range(3):
    for mask in range(64):
        if topic == 1:
            exp = 1 if (mask % 4) != 0 else 0
        elif topic == 2:
            exp = 1 if (((mask // 4) % 2) != 0 and ((mask // 8) % 4) != 0) else 0
        else:
            exp = 1 if mask >= 32 else 0
        check(f"cd_topic_{topic}_{mask}", run_elf("cd_question_topic_satisfied", [topic, mask]), exp)
check("cd_topic_bad_t", run_elf("cd_question_topic_satisfied", [3, 0]), -1)
check("cd_topic_bad_m", run_elf("cd_question_topic_satisfied", [1, 64]), -1)

for args, exp in [
    ([100000, 1, 4, 1], 25000),
    ([100001, 2, 3, 1], 33333),
    ([100000, 0, 4, 1], 0),
    ([100000, 1, 0, 1], 0),
    ([100000, 3, 4, 1], 0),
    ([-1, 1, 4, 1], -1),
    ([100000, 4, 4, 1], -1),
]:
    check(f"cd_prepay_{args}", run_elf("cd_prepayment_per_covered_trip_x100", args), exp)

for args, exp in [
    ([5, 1, 12, 1], 60),
    ([100000, 1, 100000, 1], 10000000000),  # tests int64_t overflow safety
    ([5, 0, 12, 1], 0),
    ([5, 1, 0, 1], 0),
    ([100001, 1, 1, 1], -1),
]:
    check(f"cd_trips_{args}", run_elf("cd_total_trips_from_fleet_plan", args), exp)

for args, exp in [
    ([5, 1, 12, 1, 0], 1),
    ([5, 1, 12, 1, 1], 2),
    ([5, 0, 12, 1, 1], 0),
    ([5, 1, 12, 1, 2], -1),
]:
    check(f"cd_trips_st_{args}", run_elf("cd_total_trips_status", args), exp)

for args, exp in [
    ([100, 1, 2, 1, 3, 1, 4, 1], 3),
    ([100, 1, 2, 1, 0, 1, 4, 1], 1),
    ([0, 1, 2, 1, 3, 1, 4, 1], 2),
    ([0, 0, 0, 0, 0, 0, 0, 0], 0),
    ([100, 5, 2, 1, 3, 1, 4, 1], -1),
]:
    check(f"cd_imp_{args}", run_elf("cd_implications_mask", args), exp)

for hr in (0, 1):
    for st in range(4):
        exp = 0 if hr == 0 else (1 if st == 1 else 0)
        check(f"cd_cc_{hr}_{st}", run_elf("cd_cross_channel_blocks_outbound", [hr, st]), exp)
check("cd_cc_bad", run_elf("cd_cross_channel_blocks_outbound", [2, 1]), -1)

# 5. Module 3: customer-counteroffer-policy
ok_co = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
check("co_ok_pe", run_elf("counteroffer_policy_enabled", ok_co), 1)
check("co_ok_dc", run_elf("counteroffer_delivery_code", ok_co), 0)
check("co_ok_cp", run_elf("counteroffer_can_proceed", ok_co), 1)
check("co_ok_flags", run_elf("counteroffer_flags", ok_co), 7)

# Omitting any safety flag disables policy & can_proceed
for idx in range(7):
    v = list(ok_co); v[idx] = 0
    check(f"co_safety_{idx}_pe", run_elf("counteroffer_policy_enabled", v), 0)
    check(f"co_safety_{idx}_dc", run_elf("counteroffer_delivery_code", v), 0)
    check(f"co_safety_{idx}_cp", run_elf("counteroffer_can_proceed", v), 0)
    check(f"co_safety_{idx}_flags", run_elf("counteroffer_flags", v), 2)

# Delivery state matrix
for rows, scope, ds, rm, exp_dc in [
    (0, 1, 1, 1, 1),
    (1, 0, 1, 1, 2),
    (1, 1, 0, 1, 1),
    (1, 1, 1, 0, 0),
    (1, 1, 2, 1, 0),
    (1, 1, 2, 0, 3),
    (1, 1, 3, 1, 1),
]:
    v = [1, 1, 1, 1, 1, 1, 1, rows, scope, ds, rm]
    check(f"co_del_{rows}{scope}{ds}{rm}_dc", run_elf("counteroffer_delivery_code", v), exp_dc)
    check(f"co_del_{rows}{scope}{ds}{rm}_flags", run_elf("counteroffer_flags", v), 7 if exp_dc == 0 else 1)

check("co_bad_ds", run_elf("counteroffer_flags", [1, 1, 1, 1, 1, 1, 1, 1, 1, 4, 1]), -1)
check("co_bad_bool", run_elf("counteroffer_can_proceed", [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]), -1)

print(f"PARITY_SUMMARY PASS={PASS} FAIL={FAIL}")
sys.exit(0 if FAIL == 0 else 1)
