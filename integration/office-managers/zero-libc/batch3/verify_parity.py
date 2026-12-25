#!/usr/bin/env python3
from datetime import datetime, timezone
import hashlib
import json
import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "om_batch3_policy_gate.elf")

LINEAGE_PY_DIR = "/opt/sales-manager-runtime/current/Office Managers/Sales Managers/shared"
WP_PY_DIR = "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src"
DISC_PY_DIR = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared"


def pack_s32(vals):
    return struct.pack("<q", len(vals)) + struct.pack(f"<{len(vals)}i", *vals)


def run_elf(cmd, vals):
    r = subprocess.run([ELF, cmd], input=pack_s32(vals), capture_output=True, env={"PATH": ""})
    assert r.returncode == 0, f"{cmd} rc={r.returncode} stderr={r.stderr}"
    assert len(r.stdout) == 8, f"{cmd} stdout len={len(r.stdout)}"
    return struct.unpack("<q", r.stdout)[0]


def run_elf_raw(cmd, raw):
    r = subprocess.run([ELF, cmd], input=raw, capture_output=True, env={"PATH": ""})
    assert r.returncode == 0, f"{cmd} rc={r.returncode}"
    assert len(r.stdout) == 8, f"{cmd} stdout len={len(r.stdout)}"
    return struct.unpack("<q", r.stdout)[0]


def main():
    passed = 0

    # 0. --list & unknown CLI checks
    r_list = subprocess.run([ELF, "--list"], capture_output=True, env={"PATH": ""})
    assert r_list.returncode == 0
    cmds = [line.strip() for line in r_list.stdout.decode().splitlines() if line.strip()]
    assert len(cmds) == 15, f"expected 15 cmds, got {len(cmds)}"
    r_bad = subprocess.run([ELF, "no_such_cmd"], capture_output=True, env={"PATH": ""})
    assert r_bad.returncode == 2
    passed += 2

    # 1. execution-lineage-health live Python parity (64 cases * 4 entrypoints = 256 checks)
    sys.path.insert(0, LINEAGE_PY_DIR)
    import execution_lineage_health as elh

    lineage_cases = []
    for is_qs in (0, 1):
        for sf in (0, 1):
            for fl in (0, 1):
                lineage_cases.append([is_qs, sf, fl, 0, 1, 1, 1, 1, 0, 1, 0])
    for ov in (0, 1):
        for pp in (0, 1):
            for om in (0, 1):
                for ao in (0, 1):
                    for ba in (0, 1):
                        lineage_cases.append([0, 0, 1, 1, ov, pp, om, ao, ba, 1, 120])
    for ov in (0, 1):
        for bp in (0, 1):
            for age in (0, 179, 180, 181, 3600, 86400):
                lineage_cases.append([0, 0, 1, 0, ov, 1, 1, 1, 0, bp, age])

    for a in lineage_cases:
        is_qs, sf, fl, is_a, ov, pp, om, ao, ba, bp, age = a
        raw = {}
        if is_qs:
            raw["request_mode"] = "QUOTE_SOURCING"
        if sf:
            raw["sold"] = False
        elif fl:
            raw["sold"] = True
        item = {"raw": raw, "sell_rate": None, "sales_confirmation_evidence": ""}
        is_sold = 1 if elh._sold(item) else 0
        grace = 1 if (bp == 1 and 0 <= age <= elh.HANDOFF_IMPORT_GRACE_SECONDS) else 0
        mask = 0
        if is_sold:
            if is_a:
                if not ov: mask |= 1
                if not pp: mask |= 2
                elif ov and not om: mask |= 4
                if not ao: mask |= 8
                if ba: mask |= 16
            else:
                if not ov: mask |= 1
                if not bp: mask |= 32
        ok = 1 if mask == 0 else 0
        assert run_elf("lineage_is_sold", a) == is_sold
        assert run_elf("lineage_violation_mask", a) == mask
        assert run_elf("lineage_primary_ok", a) == ok
        assert run_elf("lineage_bus_grace_active", a) == grace
        passed += 4

    for cmd, args in [
        ("lineage_is_sold", []),
        ("lineage_is_sold", [0, 0, 1]),
        ("lineage_violation_mask", [0, 0, 1, 0, 1, 1, 1, 1, 0, 1]),
        ("lineage_primary_ok", []),
        ("lineage_bus_grace_active", [0, 0]),
        ("lineage_is_sold", [2, 0, 1, 0, 1, 1, 1, 1, 0, 1, 0]),
        ("lineage_violation_mask", [0, 0, 1, 0, 1, 1, 1, 1, 0, 1, -1]),
        ("lineage_violation_mask", [0, 0, 1, 0, 1, 1, 1, 1, 0, 1, 86401]),
        ("lineage_bus_grace_active", [0, 0, 1, 0, 1, 1, 1, 1, 0, 2, 10]),
    ]:
        assert run_elf(cmd, args) == -1
        passed += 1

    # 2. work-priority-policy live Python parity
    sys.path.insert(0, WP_PY_DIR)
    import work_priority as wp

    for x in (-10, 0, 1, 8, 20, 99):
        assert run_elf("wp_clamp_limit", [x]) == max(1, min(int(x), 20))
        passed += 1

    for claimed, has_exp, valid, has_tz, exp_ep, now_ep in [
        (0, 0, 0, 0, 0, 1700000000),
        (1, 0, 0, 0, 0, 1700000000),
        (1, 1, 0, 1, 1800000000, 1700000000),
        (1, 1, 1, 0, 1800000000, 1700000000),
        (1, 1, 1, 1, 1700000500, 1700000000),
        (1, 1, 1, 1, 1700000000, 1700000000),
        (1, 1, 1, 1, 1699999999, 1700000000),
    ]:
        now = datetime.fromtimestamp(now_ep, tz=timezone.utc)
        row = {"status": "CLAIMED" if claimed else "OPEN"}
        if has_exp:
            if not valid:
                row["claim_expires_at"] = "not-a-timestamp"
            elif not has_tz:
                row["claim_expires_at"] = datetime.fromtimestamp(exp_ep, tz=timezone.utc).replace(tzinfo=None).isoformat()
            else:
                row["claim_expires_at"] = datetime.fromtimestamp(exp_ep, tz=timezone.utc).isoformat()
        exp = 1 if wp._live_intake_lease(row, now=now) else 0
        assert run_elf("wp_live_intake_lease", [claimed, has_exp, valid, has_tz, exp_ep, now_ep]) == exp
        passed += 1

    cap = wp.MAX_INTAKE_KEYS_PER_PACKET
    for p in (0, 1, 15, 16, 17, 42, 100):
        assert run_elf("wp_packet_shown_count", [p]) == min(p, cap)
        assert run_elf("wp_packet_remaining_count", [p]) == max(0, p - cap)
        assert run_elf("wp_packet_has_more", [p]) == (1 if p > cap else 0)
        passed += 3

    for t, c, l in [(1, 1, 0), (1, 1, 1), (1, 0, 0), (0, 1, 0), (0, 0, 1)]:
        assert run_elf("wp_obligation_claimable", [t, c, l]) == (1 if (t and c and not l) else 0)
        passed += 1

    for pa, oa, da, pb, ob, db in [
        (5, 0, 200, 3, 1, 100),
        (3, 1, 100, 5, 0, 200),
        (4, 1, 300, 4, 0, 100),
        (4, 0, 100, 4, 1, 300),
        (4, 1, 100, 4, 1, 200),
        (4, 1, 200, 4, 1, 100),
        (4, 1, 150, 4, 1, 150),
    ]:
        ka = (-int(pa), not bool(oa), int(da))
        kb = (-int(pb), not bool(ob), int(db))
        exp = -1 if ka < kb else (1 if ka > kb else 0)
        assert run_elf("wp_compare_obligations", [pa, oa, da, pb, ob, db]) == exp
        passed += 1

    for cmd, args, exp in [
        ("wp_clamp_limit", [], -1),
        ("wp_clamp_limit", [99999], -1),
        ("wp_live_intake_lease", [1, 1, 1, 1, 100], -1),
        ("wp_live_intake_lease", [2, 0, 0, 0, 0, 0], -1),
        ("wp_packet_shown_count", [-1], -1),
        ("wp_packet_remaining_count", [], -1),
        ("wp_packet_has_more", [-5], -1),
        ("wp_obligation_claimable", [1, 1], -1),
        ("wp_obligation_claimable", [1, 2, 0], -1),
        ("wp_compare_obligations", [1, 0, 100, 1, 0], -2),
        ("wp_compare_obligations", [1, 2, 100, 1, 0, 100], -2),
    ]:
        assert run_elf(cmd, args) == exp
        passed += 1

    # 3. discussion-role-policy live Python parity (exhaustive 24 + 16 cases)
    sys.path.insert(0, DISC_PY_DIR)
    from discussion_role_policy import classify_message, structured_logistics_cancellation_authorized

    ACTOR = {
        "UNPROVEN_DIRECTION": 0,
        "OTHER_PARTICIPANT": 1,
        "SALES_AUTOMATION_OUTBOUND": 2,
        "MANUAL_SELF_OUTBOUND": 3,
    }
    AUTH = {
        "NONE": 0,
        "OBSERVATION_ONLY": 1,
        "AUTOMATION_EVIDENCE_ONLY": 2,
        "SALES_OWNER_CANDIDATE_REQUIRES_REASONING": 3,
    }

    for proven in (0, 1):
        for direction in (0, 1, 2):
            for has_mid in (0, 1):
                for is_known in (0, 1):
                    row = {
                        "direction_proven": proven == 1,
                        "direction": "IN" if direction == 1 else ("OUT" if direction == 2 else "SIDE"),
                        "message_id": "msg-42.0" if has_mid == 1 else "",
                    }
                    known = ["42"] if is_known == 1 else ["99"]
                    res = classify_message(row, known_automation_message_ids=known)
                    assert res["logistics_command_authorized"] is False
                    flags = (
                        (1 if res["sales_reasoning_required"] else 0)
                        | (2 if res["logistics_command_authorized"] else 0)
                        | (4 if res["manual_control_candidate"] else 0)
                    )
                    args = [proven, direction, has_mid, is_known]
                    assert run_elf("discussion_actor_class", args) == ACTOR[res["actor_class"]]
                    assert run_elf("discussion_authority_code", args) == AUTH[res["authority"]]
                    assert run_elf("discussion_reasoning_flags", args) == flags
                    passed += 3

    for cancelled in (0, 1):
        for has_src in (0, 1):
            for has_exp in (0, 1):
                for matches in (0, 1):
                    src = ("sales-a" if matches == 1 else "sales-b") if has_src == 1 else ""
                    exp_mgr = "sales-a" if has_exp == 1 else None
                    payload = {"cancelled": True if cancelled == 1 else "yes", "source_manager": src}
                    exp = 1 if structured_logistics_cancellation_authorized(payload, expected_source_manager=exp_mgr) else 0
                    assert run_elf("discussion_logistics_cancel_auth", [cancelled, has_src, has_exp, matches]) == exp
                    passed += 1

    for cmd, args in [
        ("discussion_actor_class", []),
        ("discussion_actor_class", [1, 2, 1]),
        ("discussion_authority_code", []),
        ("discussion_authority_code", [1, 2]),
        ("discussion_reasoning_flags", []),
        ("discussion_reasoning_flags", [1]),
        ("discussion_logistics_cancel_auth", []),
        ("discussion_logistics_cancel_auth", [1, 1, 1]),
        ("discussion_actor_class", [-1, 1, 0, 0]),
        ("discussion_actor_class", [2, 1, 0, 0]),
        ("discussion_actor_class", [1, 3, 0, 0]),
        ("discussion_actor_class", [1, -1, 0, 0]),
        ("discussion_actor_class", [1, 2, 2, 0]),
        ("discussion_actor_class", [1, 2, 1, -1]),
        ("discussion_authority_code", [1, 2, 1, 2]),
        ("discussion_reasoning_flags", [1, 9, 0, 0]),
        ("discussion_logistics_cancel_auth", [-1, 1, 0, 0]),
        ("discussion_logistics_cancel_auth", [2, 1, 0, 0]),
        ("discussion_logistics_cancel_auth", [1, 2, 0, 0]),
        ("discussion_logistics_cancel_auth", [1, 1, -1, 0]),
        ("discussion_logistics_cancel_auth", [1, 1, 1, 5]),
    ]:
        assert run_elf(cmd, args) == -1
        passed += 1

    # 4. Raw malformed / truncated stdin buffers fail closed
    assert run_elf_raw("lineage_is_sold", b"") == -1
    assert run_elf_raw("lineage_is_sold", b"\x01\x02\x03") == -1
    assert run_elf_raw("wp_compare_obligations", struct.pack("<q", 6) + b"\x00\x01") == -2
    assert run_elf_raw("discussion_actor_class", struct.pack("<q", -1)) == -1
    assert run_elf_raw("discussion_actor_class", struct.pack("<q", 999)) == -1
    passed += 5

    # 5. Determinism output check
    h1 = hashlib.sha256(open(ELF, "rb").read()).hexdigest()
    r1 = subprocess.run([ELF, "lineage_violation_mask"], input=pack_s32([0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 120]), capture_output=True, env={"PATH": ""})
    r2 = subprocess.run([ELF, "lineage_violation_mask"], input=pack_s32([0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 120]), capture_output=True, env={"PATH": ""})
    assert r1.stdout == r2.stdout == struct.pack("<q", 28)
    passed += 1

    print(json.dumps({
        "ok": True,
        "binary": "om_batch3_policy_gate.elf",
        "bytes": os.path.getsize(ELF),
        "sha256": h1,
        "checks_passed": passed,
        "det": True,
    }, indent=2))


if __name__ == "__main__":
    main()
