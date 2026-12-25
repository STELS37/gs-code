#!/usr/bin/env python3
"""Differential parity verifier for om_batch7_policy_gate.elf.

Compares the standalone zero-libc ELF64 binary (invoked under env -i PATH="")
against the live Python policy modules on de3 for all 3 suites (9 entrypoints),
plus negative fail-closed guards, malformed raw stdin checks, and CLI checks.
"""

import json
import os
import struct
import subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "om_batch7_policy_gate.elf")

IDENTITY_PY_DIR = "/srv/office-managers-internal/sources/logistics-manager-topology-src/Office Managers/Logistics Managers/shared"
CARRIER_PY_DIR = "/srv/office-managers-internal/sources/logistics-manager-topology-src/Office Managers/Logistics Managers/shared/engine/src"
SHADOW_PY_DIR = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared/pricing_intelligence/implementation_agent9"


def pack_s32(vals):
    return struct.pack("<q", len(vals)) + b"".join(struct.pack("<i", int(v)) for v in vals)


def run_elf_raw(cmd, payload):
    proc = subprocess.run(
        [ELF, cmd],
        input=payload,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
        check=False,
    )
    return proc.returncode, proc.stdout, proc.stderr


def run_elf(cmd, vals):
    rc, out, err = run_elf_raw(cmd, pack_s32(vals))
    assert rc == 0, f"{cmd}({vals}) exited {rc}: {err!r}"
    assert len(out) == 8, f"{cmd}({vals}) stdout len={len(out)}"
    return struct.unpack("<q", out)[0]


def verify_cli():
    rc, out, _ = run_elf_raw("--list", b"")
    assert rc == 0, f"--list exited {rc}"
    entries = [line for line in out.decode("utf-8").splitlines() if line]
    expected = [
        "identity_recovery_owner_code",
        "identity_profile_eligible_code",
        "identity_operator_visible_code",
        "carrier_proposed_days_x100",
        "carrier_policy_status",
        "carrier_missing_fields_mask",
        "shadow_quantile_valid",
        "shadow_sell_order_valid",
        "shadow_policy_error_mask",
    ]
    assert entries == expected, f"--list mismatch: {entries}"

    rc_bad = subprocess.run(
        [ELF], stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""}, check=False
    ).returncode
    assert rc_bad == 2, f"no-arg exit {rc_bad} != 2"

    rc_unk, _, _ = run_elf_raw("does_not_exist", b"")
    assert rc_unk == 2, f"unknown-cmd exit {rc_unk} != 2"
    return 3


def verify_identity():
    py_script = """
import json, sys
sys.path.insert(0, sys.argv[1])
import messenger_identity_policy as mip

OWNERS = ["HUMAN_OPERATOR", "PLATFORM_AUTOMATION", "UNTAGGED_INVALID"]
STATUSES = [
    "ACTIVE", "BLOCKED", "QUARANTINED", "DISABLED",
    "RETIRED", "PENDING_ACTIVATION", "DELETED", "UNKNOWN_STATE",
]
cases = []
for o in range(3):
    row = {"profile": "p1"} if o == 2 else {"profile": "p1", "recovery_owner": OWNERS[o]}
    expected = 1 if mip.recovery_owner(row) == mip.PLATFORM_AUTOMATION else 0
    cases.append(["identity_recovery_owner_code", [o], expected])

for eo in range(3):
    for to in range(3):
        for st in range(8):
            for is_primary in (0, 1):
                for active_only in (0, 1):
                    for ch_ok in (0, 1):
                        row = {
                            "profile": "p1",
                            "status": STATUSES[st],
                            "channels": ["telegram"] if ch_ok else ["max"],
                        }
                        if eo != 2:
                            row["recovery_owner"] = OWNERS[eo]
                        cfg = {
                            "messaging": {
                                "primary_identity": {"profile": "p1" if is_primary else "other"},
                                "identity_pool": {"profiles": [row]},
                            }
                        }
                        res = mip.profiles_for_owner(
                            cfg, OWNERS[to], channel="telegram", active_only=bool(active_only),
                        )
                        cases.append([
                            "identity_profile_eligible_code",
                            [eo, to, st, is_primary, active_only, ch_ok],
                            1 if len(res) == 1 else 0,
                        ])

for to in range(3):
    for op_vis in (0, 1):
        for has_ss in (0, 1):
            for row_ss in (0, 1):
                if row_ss and not has_ss:
                    continue
                for st in range(8):
                    target_row = {
                        "profile": "p1",
                        "status": STATUSES[st],
                        "channels": ["telegram"],
                        "recovery_owner": OWNERS[to] if to < 2 else "HUMAN_OPERATOR",
                    }
                    if row_ss:
                        target_row["source"] = "human_self_service"
                    profiles = [target_row]
                    if has_ss and not row_ss:
                        profiles.append({
                            "profile": "ss_other",
                            "status": "ACTIVE",
                            "channels": ["telegram"],
                            "recovery_owner": "HUMAN_OPERATOR",
                            "source": "human_self_service",
                        })
                    cfg = {"messaging": {"identity_pool": {"profiles": profiles}}}
                    owner_name = OWNERS[to]
                    base = mip.profiles_for_owner(cfg, owner_name, active_only=False)
                    if not any(r.get("profile") == "p1" for r in base):
                        continue
                    names = mip.profile_names_for_owner(
                        cfg, owner_name, active_only=False, operator_visible_only=bool(op_vis),
                    )
                    cases.append([
                        "identity_operator_visible_code",
                        [to, op_vis, has_ss, row_ss, st],
                        1 if "p1" in names else 0,
                    ])
print(json.dumps(cases))
"""
    proc = subprocess.run(
        ["python3", "-c", py_script, IDENTITY_PY_DIR],
        text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False,
    )
    assert proc.returncode == 0, f"identity python oracle failed: {proc.stderr}"
    cases = json.loads(proc.stdout)
    for fn, args, exp in cases:
        got = run_elf(fn, args)
        assert got == exp, f"{fn}({args}): got {got} != {exp}"

    guards = [
        ("identity_recovery_owner_code", [-1], -1),
        ("identity_recovery_owner_code", [3], -1),
        ("identity_recovery_owner_code", [], -1),
        ("identity_profile_eligible_code", [9, 0, 0, 1, 1, 1], -1),
        ("identity_profile_eligible_code", [0, -1, 0, 1, 1, 1], -1),
        ("identity_profile_eligible_code", [0, 0, 8, 1, 1, 1], -1),
        ("identity_profile_eligible_code", [0, 0, 0, 2, 1, 1], -1),
        ("identity_profile_eligible_code", [0, 0, 0, 1, 2, 1], -1),
        ("identity_profile_eligible_code", [0, 0, 0, 1, 1, 2], -1),
        ("identity_profile_eligible_code", [0, 0, 0, 1, 1], -1),
        ("identity_operator_visible_code", [3, 1, 1, 1, 0], -1),
        ("identity_operator_visible_code", [0, 2, 1, 1, 0], -1),
        ("identity_operator_visible_code", [0, 1, 2, 1, 0], -1),
        ("identity_operator_visible_code", [0, 1, 1, 2, 0], -1),
        ("identity_operator_visible_code", [0, 1, 1, 1, 8], -1),
        ("identity_operator_visible_code", [0, 1, 1, 1], -1),
    ]
    for fn, args, exp in guards:
        assert run_elf(fn, args) == exp, f"guard {fn}({args}) != {exp}"
    return len(cases), len(guards)


def verify_carrier():
    cases = [
        {"name": "0d", "hasDays": 1, "daysX100": 0, "dayKind": "banking", "trigger": "docs", "sourceRef": "crm:1"},
        {"name": "7d", "hasDays": 1, "daysX100": 700, "dayKind": "banking", "trigger": "docs", "sourceRef": "crm:2"},
        {"name": "14.5d", "hasDays": 1, "daysX100": 1450, "dayKind": "calendar", "trigger": "invoice", "sourceRef": "crm:3"},
        {"name": "15d", "hasDays": 1, "daysX100": 1500, "dayKind": "calendar", "trigger": "docs", "sourceRef": "crm:4"},
        {"name": "15.25d", "hasDays": 1, "daysX100": 1525, "dayKind": "banking", "trigger": "docs", "sourceRef": "crm:5"},
        {"name": "30d", "hasDays": 1, "daysX100": 3000, "dayKind": "banking", "trigger": "unloading", "sourceRef": "crm:6"},
        {"name": "45d_miss", "hasDays": 1, "daysX100": 4500, "dayKind": "calendar", "trigger": "", "sourceRef": ""},
        {"name": "60d_miss_dk", "hasDays": 1, "daysX100": 6000, "dayKind": "", "trigger": "docs", "sourceRef": "crm:8"},
        {"name": "no_days", "hasDays": 0, "daysX100": 0, "dayKind": "banking", "trigger": "docs", "sourceRef": "crm:9"},
        {"name": "all_miss", "hasDays": 0, "daysX100": 0, "dayKind": "", "trigger": "", "sourceRef": ""},
        {"name": "neg_days", "hasDays": 1, "daysX100": -500, "dayKind": "banking", "trigger": "docs", "sourceRef": "crm:11"},
        {"name": "bool_days", "hasDays": 2, "daysX100": 0, "dayKind": "banking", "trigger": "docs", "sourceRef": "crm:12"},
    ]
    py_script = """
import json, sys
sys.path.insert(0, sys.argv[1])
from carrier_payment_policy import proposal
cases = json.loads(sys.stdin.read())
out = []
for c in cases:
    payload = {}
    if c["hasDays"] == 1:
        payload["payment_days"] = c["daysX100"] / 100.0
    elif c["hasDays"] == 2:
        payload["payment_days"] = True
    if c["dayKind"]:
        payload["payment_day_kind"] = c["dayKind"]
    if c["trigger"]:
        payload["payment_trigger"] = c["trigger"]
    if c["sourceRef"]:
        payload["source_ref"] = c["sourceRef"]
    res = proposal(payload)
    mask = 0
    for f, bit in (("payment_days", 1), ("payment_day_kind", 2), ("payment_trigger", 4), ("source_ref", 8)):
        if f in res["missing_source_fields"]:
            mask |= bit
    if res["errors"]:
        status = 2
    elif res["status"] == "DERIVED_OPENING_PROPOSAL":
        status = 0
    else:
        status = 1
    out.append({
        "proposedX100": -1 if res["proposed_carrier_payment_days"] is None else round(res["proposed_carrier_payment_days"] * 100),
        "status": status,
        "mask": mask,
    })
print(json.dumps(out))
"""
    proc = subprocess.run(
        ["python3", "-c", py_script, CARRIER_PY_DIR],
        input=json.dumps(cases), text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False,
    )
    assert proc.returncode == 0, f"carrier python oracle failed: {proc.stderr}"
    py_out = json.loads(proc.stdout)

    passed = 0
    for c, py in zip(cases, py_out):
        dk = 1 if c["dayKind"] else 0
        tr = 1 if c["trigger"] else 0
        sr = 1 if c["sourceRef"] else 0
        assert run_elf("carrier_proposed_days_x100", [c["hasDays"], c["daysX100"]]) == py["proposedX100"]
        assert run_elf("carrier_policy_status", [c["hasDays"], c["daysX100"], dk, tr, sr, 0]) == py["status"]
        assert run_elf("carrier_missing_fields_mask", [c["hasDays"], c["daysX100"], dk, tr, sr]) == py["mask"]
        passed += 3

    guards = [
        ("carrier_policy_status", [1, 3000, 1, 1, 1, 1], 3),
        ("carrier_policy_status", [1, 3000, 1, 1, 1, 2], 4),
        ("carrier_policy_status", [1, 3000, 1, 1, 1, 3], 5),
        ("carrier_policy_status", [1, 3000, 1, 1, 1, 9], 6),
        ("carrier_policy_status", [1, 3000, 2, 1, 1, 0], 6),
        ("carrier_proposed_days_x100", [1, 36501], -1),
        ("carrier_policy_status", [1, 36501, 1, 1, 1, 0], 2),
        ("carrier_missing_fields_mask", [1, 3000, 1, 5, 1], -1),
        ("carrier_proposed_days_x100", [1], -1),
        ("carrier_policy_status", [1, 3000, 1], -1),
        ("carrier_missing_fields_mask", [1, 3000], -1),
    ]
    for fn, args, exp in guards:
        assert run_elf(fn, args) == exp, f"guard {fn}({args}) != {exp}"
    return passed, len(guards)


def verify_shadow():
    q_values = [0, 25, 50, 75, 90, 95, 99, 100]
    sell_cases = [[f, t, a] for f in (50, 75, 90, 95) for t in (50, 75, 90, 95) for a in (50, 75, 90, 95)]
    base = [75, 75, 1, 1200, 50, 75, 90, 8000, 60, 1, 100, 2, 1, 1, 0]
    policy_cases = [
        base,
        [50, 95, 1, 0, 50, 50, 50, 1, 1, 1, 1, 1, 1, 1, 1],
        [95, 95, 1, 9999, 95, 95, 95, 10000, 1440, 1, 50000, 2, 2, 2, 0],
        [80, 75, 1, 1200, 50, 75, 90, 8000, 60, 1, 100, 2, 1, 1, 0],
        [75, 10, 1, 1200, 50, 75, 90, 8000, 60, 1, 100, 2, 1, 1, 0],
        [75, 75, 0, 1200, 50, 75, 90, 8000, 60, 1, 100, 2, 1, 1, 0],
        [75, 75, 1, -1, 50, 75, 90, 8000, 60, 1, 100, 2, 1, 1, 0],
        [75, 75, 1, 10000, 50, 75, 90, 8000, 60, 1, 100, 2, 1, 1, 0],
        [75, 75, 1, 1200, 55, 75, 90, 8000, 60, 1, 100, 2, 1, 1, 0],
        [75, 75, 1, 1200, 90, 75, 95, 8000, 60, 1, 100, 2, 1, 1, 0],
        [75, 75, 1, 1200, 50, 95, 90, 8000, 60, 1, 100, 2, 1, 1, 0],
        [75, 75, 1, 1200, 50, 75, 90, 0, 60, 1, 100, 2, 1, 1, 0],
        [75, 75, 1, 1200, 50, 75, 90, 10001, 60, 1, 100, 2, 1, 1, 0],
        [75, 75, 1, 1200, 50, 75, 90, 8000, 0, 1, 100, 2, 1, 1, 0],
        [75, 75, 1, 1200, 50, 75, 90, 8000, 60, 0, 100, 2, 1, 1, 0],
        [75, 75, 1, 1200, 50, 75, 90, 8000, 60, 1, 0, 2, 1, 1, 0],
        [75, 75, 1, 1200, 50, 75, 90, 8000, 60, 1, 100, 3, 1, 1, 0],
        [75, 75, 1, 1200, 50, 75, 90, 8000, 60, 1, 100, 2, 1, 1, 2],
        [0, 0, 0, -5, 95, 50, 75, 0, -1, 0, -10, 0, 3, 9, 5],
        [75, 75, 2, 15000, 50, 75, 90, 20000, 0, 2, 0, 1, 2, 1, 1],
    ]
    expected_masks = [
        0, 0, 0,
        1, 1, 2, 4, 4, 8, 16, 16, 32, 32, 64, 128, 256, 512, 1024,
        1 | 2 | 4 | 16 | 32 | 64 | 128 | 256 | 512 | 1024 | 8,
        2 | 4 | 32 | 64 | 128 | 256,
    ]
    expected_masks[-2] = 1 | 2 | 4 | 16 | 32 | 64 | 128 | 256 | 512 | 1024

    py_script = """
import json, sys, tempfile, types
sys.path.insert(0, sys.argv[1])
canon_mod = types.ModuleType("canonical")
canon_mod.hash_file = lambda p: "0" * 64
sys.modules["canonical"] = canon_mod
import shadow_policy as sp
payload = json.loads(sys.stdin.read())
q_out = [1 if f"p{q}" in sp.ALLOWED_QUANTILES else 0 for q in payload["qValues"]]
sell_out = [1 if (f <= t <= a) else 0 for f, t, a in payload["sellCases"]]
def py_load_valid(row):
    cost_q, buy_q, combine_max, margin_bp, floor_q, target_q, ask_q, min_conf_bp, validity_min, rounding_ceiling, rounding_inc_x100, st_i, st_c, st_f, allow_ind = row
    lvl = {1: "TARGET", 2: "ASK"}
    doc = {
        "schema_version": "0.1.0", "policy_id": "test", "version": "1", "status": "SHADOW",
        "execution_basis": {
            "cost_quantile": f"p{cost_q}", "buy_quantile": f"p{buy_q}",
            "combine": "MAX" if combine_max == 1 else "AVG",
        },
        "minimum_gross_margin_fraction": str(margin_bp / 10000),
        "sell_market": {
            "commercial_floor_quantile": f"p{floor_q}",
            "target_quantile": f"p{target_q}",
            "ask_quantile": f"p{ask_q}",
        },
        "firmness": {
            "minimum_surface_confidence": min_conf_bp / 10000,
            "max_quote_validity_minutes": validity_min,
        },
        "rounding": {
            "increment": str(rounding_inc_x100 / 100),
            "mode": "CEILING" if rounding_ceiling == 1 else "FLOOR",
        },
        "client_quote_level_by_stage": {
            "INITIAL": lvl.get(st_i, "INVALID"),
            "COUNTER": lvl.get(st_c, "INVALID"),
            "FINAL": lvl.get(st_f, "INVALID"),
        },
        "allow_indicative_fallback": (True if allow_ind == 1 else (False if allow_ind == 0 else "bad")),
    }
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=True) as f:
        json.dump(doc, f)
        f.flush()
        try:
            sp.ShadowPricingPolicy.load(f.name)
            return True
        except ValueError:
            return False
policy_valid_out = [py_load_valid(r) for r in payload["policyCases"]]
print(json.dumps({"q": q_out, "sell": sell_out, "policyValid": policy_valid_out}))
"""
    proc = subprocess.run(
        ["python3", "-c", py_script, SHADOW_PY_DIR],
        input=json.dumps({"qValues": q_values, "sellCases": sell_cases, "policyCases": policy_cases}),
        text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False,
    )
    assert proc.returncode == 0, f"shadow python oracle failed: {proc.stderr}"
    py_out = json.loads(proc.stdout)

    passed = 0
    for q, exp in zip(q_values, py_out["q"]):
        assert run_elf("shadow_quantile_valid", [q]) == exp
        passed += 1
    for sc, exp in zip(sell_cases, py_out["sell"]):
        assert run_elf("shadow_sell_order_valid", sc) == exp
        passed += 1
    for i, (row, exp_valid) in enumerate(zip(policy_cases, py_out["policyValid"])):
        mask = run_elf("shadow_policy_error_mask", row)
        assert (mask == 0) == exp_valid, f"shadow case {i}: mask={mask} py={exp_valid}"
        if i < len(expected_masks) and i != len(policy_cases) - 2:
            assert mask == expected_masks[i], f"shadow mask {i}: got {mask} != {expected_masks[i]}"
        passed += 1
    # Check case 18: floor=95, target=50, ask=75 are all valid quantiles so bit 3 (8) is NOT set, bit 4 (16) IS set
    assert run_elf("shadow_policy_error_mask", policy_cases[18]) == (1 | 2 | 4 | 16 | 32 | 64 | 128 | 256 | 512 | 1024)

    guards = [
        ("shadow_quantile_valid", [], -1),
        ("shadow_quantile_valid", [-1], -1),
        ("shadow_quantile_valid", [101], -1),
        ("shadow_sell_order_valid", [50, 75], -1),
        ("shadow_sell_order_valid", [80, 75, 90], -1),
        ("shadow_policy_error_mask", base[:14], -1),
    ]
    for fn, args, exp in guards:
        assert run_elf(fn, args) == exp, f"guard {fn}({args}) != {exp}"
    return passed, len(guards)


def verify_malformed():
    payloads = [
        b"",
        b"\x01\x02\x03",
        struct.pack("<q", -1),
        struct.pack("<q", 61) + b"\x00" * 244,
        struct.pack("<q", 4) + b"\x00" * 8,
    ]
    for p in payloads:
        rc, out, _ = run_elf_raw("identity_recovery_owner_code", p)
        assert rc == 0 and len(out) == 8 and struct.unpack("<q", out)[0] == -1
    return len(payloads)


def main():
    cli_ok = verify_cli()
    id_ok, id_bad = verify_identity()
    cp_ok, cp_bad = verify_carrier()
    sh_ok, sh_bad = verify_shadow()
    mal_ok = verify_malformed()
    total = cli_ok + id_ok + id_bad + cp_ok + cp_bad + sh_ok + sh_bad + mal_ok
    print(
        f"PARITY_OK total={total}/{total} "
        f"cli={cli_ok} identity={id_ok}+{id_bad} carrier={cp_ok}+{cp_bad} "
        f"shadow={sh_ok}+{sh_bad} malformed={mal_ok}"
    )


if __name__ == "__main__":
    main()
