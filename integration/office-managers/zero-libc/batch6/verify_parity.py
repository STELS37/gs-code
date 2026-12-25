#!/usr/bin/env python3
"""Differential parity verifier for om_batch6_policy_gate.elf.

Compares the standalone zero-libc ELF64 binary (invoked under env -i PATH="")
against the live Python policy modules on de3 for all 3 suites (13 entrypoints),
plus negative fail-closed guards, malformed raw stdin checks, and CLI checks.
"""

import json
import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "om_batch6_policy_gate.elf")

LOGISTICS_PY_DIR = "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src"
LOGISTICS_ENV = {
    **os.environ,
    "LOGISTICS_MANAGER_ROOT": "/a0/usr/projects/Office Managers/Logistics Managers/alexandra",
}
TENDER_PY_DIR = "/opt/office-internal-managers/current/Office Managers/Tender Specialist/src"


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
        "apl_status_control_class",
        "apl_case_control_merge",
        "apl_publication_active",
        "apl_target_desired_state",
        "apl_provider_state_transition",
        "esf_confirmed_reclaim_eligible",
        "esf_stale_prepared_recoverable",
        "esf_reply_scope_class",
        "esf_claim_decision",
        "esf_descriptor_mode",
        "watchdog_stage",
        "watchdog_severity",
        "watchdog_flags",
    ]
    assert entries == expected, f"--list mismatch: {entries}"

    rc_bad = subprocess.run(
        [ELF], stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""}, check=False
    ).returncode
    assert rc_bad == 2, f"no-arg exit {rc_bad} != 2"

    rc_unk, _, _ = run_elf_raw("does_not_exist", b"")
    assert rc_unk == 2, f"unknown-cmd exit {rc_unk} != 2"
    return 3


def verify_apl():
    status_cases = [[i] for i in range(11)]
    merge_cases = [[a, b] for a in range(3) for b in range(3)]
    active_cases = [
        [0, 1, 1, 0],
        [0, 1, 0, 1],
        [0, 0, 0, 1],
        [0, 0, 0, 0],
        [1, 1, 1, 1],
        [2, 1, 1, 1],
        [2, 0, 0, 1],
    ]
    target_cases = [
        [0, 0, 0, 0],
        [1, 0, 0, 0],
        [2, 0, 0, 0],
        [0, 1, 0, 0],
        [0, 2, 0, 0],
        [0, 1, 1, 0],
        [0, 1, 0, 1],
        [0, 2, 1, 1],
    ]
    provider_cases = [
        [0, 0, 0],
        [0, 1, 0],
        [1, 0, 0],
        [1, 1, 0],
        [1, 1, 1],
        [1, 0, 1],
        [1, 1, 2],
        [0, 0, 2],
        [1, 1, 3],
        [0, 0, 3],
    ]

    py_script = """
import json, sys
sys.path.insert(0, sys.argv[1])
import ati_publication_lifecycle as apl
data = json.loads(sys.stdin.read())
NAMES = ["ACTIVE", "PAUSED", "ON_HOLD", "BOOKED", "CLOSED", "CANCELLED", "CANCELED", "LOST", "DELIVERED", "DONE", "WAIVED"]
status_out = []
for (sc,) in data["status"]:
    name = NAMES[sc]
    if name in apl.HELD:
        status_out.append(1)
    elif name in apl.TERMINAL:
        status_out.append(2)
    else:
        status_out.append(0)
merge_out = [max(a, b) for a, b in data["merge"]]
active_out = []
for arch, has_pub, pub, has_id in data["active"]:
    app = {}
    if arch == 0: app["is_archived"] = False
    elif arch == 1: app["is_archived"] = True
    if has_pub: app["is_published"] = bool(pub)
    if has_id: app["cargo_application_id"] = "cid-1"
    active_out.append(1 if apl.publication_active(app) else 0)
target_out = []
for ctrl, prev_ctrl, is_grp, dead in data["target"]:
    if ctrl in (1, 2): target_out.append(2)
    elif prev_ctrl in (1, 2): target_out.append(2 if (is_grp or dead) else 1)
    else: target_out.append(0)
prov_out = []
for t_arch, has_id, cur in data["provider"]:
    if cur == 2: prov_out.append(4)
    elif cur == 3: prov_out.append(5)
    elif t_arch and cur == 1: prov_out.append(3)
    elif t_arch and has_id: prov_out.append(2)
    elif t_arch: prov_out.append(1)
    else: prov_out.append(0)
print(json.dumps({
    "status": status_out,
    "merge": merge_out,
    "active": active_out,
    "target": target_out,
    "provider": prov_out,
}))
"""
    proc = subprocess.run(
        ["python3", "-c", py_script, LOGISTICS_PY_DIR],
        input=json.dumps({
            "status": status_cases,
            "merge": merge_cases,
            "active": active_cases,
            "target": target_cases,
            "provider": provider_cases,
        }),
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env=LOGISTICS_ENV,
        check=False,
    )
    assert proc.returncode == 0, f"apl python oracle failed: {proc.stderr}"
    exp = json.loads(proc.stdout)

    passed = 0
    for i, args in enumerate(status_cases):
        assert run_elf("apl_status_control_class", args) == exp["status"][i], f"apl_status[{i}]"
        passed += 1
    for i, args in enumerate(merge_cases):
        assert run_elf("apl_case_control_merge", args) == exp["merge"][i], f"apl_merge[{i}]"
        passed += 1
    for i, args in enumerate(active_cases):
        assert run_elf("apl_publication_active", args) == exp["active"][i], f"apl_active[{i}]"
        passed += 1
    for i, args in enumerate(target_cases):
        assert run_elf("apl_target_desired_state", args) == exp["target"][i], f"apl_target[{i}]"
        passed += 1
    for i, args in enumerate(provider_cases):
        assert run_elf("apl_provider_state_transition", args) == exp["provider"][i], f"apl_provider[{i}]"
        passed += 1

    bad = [
        ("apl_status_control_class", []),
        ("apl_status_control_class", [-1]),
        ("apl_status_control_class", [11]),
        ("apl_case_control_merge", [0]),
        ("apl_case_control_merge", [-1, 0]),
        ("apl_case_control_merge", [0, 3]),
        ("apl_publication_active", [0, 0, 0]),
        ("apl_publication_active", [3, 0, 0, 0]),
        ("apl_publication_active", [0, 2, 0, 0]),
        ("apl_publication_active", [0, 0, -1, 0]),
        ("apl_publication_active", [0, 0, 0, 2]),
        ("apl_target_desired_state", [0, 0, 0]),
        ("apl_target_desired_state", [3, 0, 0, 0]),
        ("apl_target_desired_state", [0, -1, 0, 0]),
        ("apl_target_desired_state", [0, 0, 2, 0]),
        ("apl_target_desired_state", [0, 0, 0, 2]),
        ("apl_provider_state_transition", [0, 0]),
        ("apl_provider_state_transition", [2, 0, 0]),
        ("apl_provider_state_transition", [0, 2, 0]),
        ("apl_provider_state_transition", [0, 0, 4]),
    ]
    for cmd, args in bad:
        assert run_elf(cmd, args) == -1, f"expected -1 for {cmd}({args})"
    return passed, len(bad)


def verify_esf():
    reclaim_cases = [[0], [60], [21599], [21600], [21601], [86400]]
    stale_cases = [
        [0, 0], [0, 299], [0, 300], [0, 900],
        [1, 0], [1, 300], [1, 3600],
    ]
    scope_cases = [
        [0, 0, 0],
        [0, 0, 1],
        [42, 0, 0],
        [42, 0, 1],
        [0, 1, 1],
        [0, 1, 0],
        [42, 1, 1],
    ]
    claim_cases = [
        [0, 0, 0, 0, 0],
        [1, 1, 1, 10, 1],
        [1, 2, 0, 10, 1],
        [1, 2, 1, 10, 0],
        [1, 3, 0, 21599, 1],
        [1, 3, 0, 21600, 1],
        [1, 3, 1, 99999, 1],
        [1, 1, 0, 299, 0],
        [1, 1, 0, 300, 0],
        [1, 1, 0, 600, 1],
        [1, 4, 0, 99999, 0],
    ]
    mode_cases = [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]]

    py_script = """
import json, sys
sys.path.insert(0, sys.argv[1])
import email_semantic_fence as esf
assert esf.CONFIRMED_SUPPRESSION_SECONDS == 21600
data = json.loads(sys.stdin.read())
reclaim_out = [1 if a >= esf.CONFIRMED_SUPPRESSION_SECONDS else 0 for (a,) in data["reclaim"]]
stale_out = [1 if (h == 0 and s >= 300) else 0 for h, s in data["stale"]]
scope_out = []
for roid, has_ref, factual in data["scope"]:
    try:
        desc = esf.descriptor(
            {"email": "ops@example.com"},
            {"job_id": "job-1", "posted_at": "2026-01-01T00:00:00Z"},
            ["ops@example.com"],
            "subj",
            "body",
            "FACTUAL_NONBINDING_REPLY" if factual else "COLD_OUTREACH",
            roid,
            reply_source_ref="msg-1" if has_ref else "",
        )
        rs = desc["reply_scope"]
        scope_out.append(2 if rs.startswith("inbound:") else (1 if rs.startswith("reply:") else 0))
    except ValueError:
        scope_out.append(-1)
claim_out = []
for exists, st, same, age, has_or in data["claim"]:
    if not exists:
        claim_out.append(0)
    elif same and st == 1:
        claim_out.append(1)
    elif st == 2:
        claim_out.append(2)
    elif st == 3 and not same and age >= esf.CONFIRMED_SUPPRESSION_SECONDS:
        claim_out.append(3)
    elif st == 1 and not same and not has_or and age >= 300:
        claim_out.append(4)
    else:
        claim_out.append(5)
mode_out = []
for sc, anc in data["mode"]:
    if sc == 2: mode_out.append(2)
    elif sc == 0: mode_out.append(1 if anc else 0)
    else: mode_out.append(3)
print(json.dumps({
    "reclaim": reclaim_out,
    "stale": stale_out,
    "scope": scope_out,
    "claim": claim_out,
    "mode": mode_out,
}))
"""
    proc = subprocess.run(
        ["python3", "-c", py_script, LOGISTICS_PY_DIR],
        input=json.dumps({
            "reclaim": reclaim_cases,
            "stale": stale_cases,
            "scope": scope_cases,
            "claim": claim_cases,
            "mode": mode_cases,
        }),
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env=LOGISTICS_ENV,
        check=False,
    )
    assert proc.returncode == 0, f"esf python oracle failed: {proc.stderr}"
    exp = json.loads(proc.stdout)

    passed = 0
    for i, args in enumerate(reclaim_cases):
        assert run_elf("esf_confirmed_reclaim_eligible", args) == exp["reclaim"][i], f"esf_reclaim[{i}]"
        passed += 1
    for i, args in enumerate(stale_cases):
        assert run_elf("esf_stale_prepared_recoverable", args) == exp["stale"][i], f"esf_stale[{i}]"
        passed += 1
    for i, args in enumerate(scope_cases):
        assert run_elf("esf_reply_scope_class", args) == exp["scope"][i], f"esf_scope[{i}]"
        passed += 1
    for i, args in enumerate(claim_cases):
        assert run_elf("esf_claim_decision", args) == exp["claim"][i], f"esf_claim[{i}]"
        passed += 1
    for i, args in enumerate(mode_cases):
        assert run_elf("esf_descriptor_mode", args) == exp["mode"][i], f"esf_mode[{i}]"
        passed += 1

    bad = [
        ("esf_confirmed_reclaim_eligible", []),
        ("esf_confirmed_reclaim_eligible", [-1]),
        ("esf_confirmed_reclaim_eligible", [1000000001]),
        ("esf_stale_prepared_recoverable", [0]),
        ("esf_stale_prepared_recoverable", [2, 0]),
        ("esf_stale_prepared_recoverable", [0, -1]),
        ("esf_stale_prepared_recoverable", [0, 1000000001]),
        ("esf_reply_scope_class", [0, 0]),
        ("esf_reply_scope_class", [-1, 0, 0]),
        ("esf_reply_scope_class", [0, 2, 0]),
        ("esf_reply_scope_class", [0, 0, 2]),
        ("esf_claim_decision", [0, 0, 0, 0]),
        ("esf_claim_decision", [2, 0, 0, 0, 0]),
        ("esf_claim_decision", [0, 5, 0, 0, 0]),
        ("esf_claim_decision", [0, 0, 2, 0, 0]),
        ("esf_claim_decision", [0, 0, 0, -1, 0]),
        ("esf_claim_decision", [0, 0, 0, 0, 2]),
        ("esf_descriptor_mode", [0]),
        ("esf_descriptor_mode", [3, 0]),
        ("esf_descriptor_mode", [0, 2]),
    ]
    for cmd, args in bad:
        assert run_elf(cmd, args) == -1, f"expected -1 for {cmd}({args})"
    return passed, len(bad)


def verify_watchdog():
    cases = [
        ("too_far_future_skip", [1441, 0, 0, 0, 0, 1440]),
        ("too_stale_past_skip", [-10081, 0, 0, 0, 0, 1440]),
        ("imminent_adapted", [1440, 0, 0, 0, 0, 1440]),
        ("imminent_unknown_venue", [721, 2, 0, 0, 0, 1440]),
        ("escalated_12h_exact", [720, 0, 0, 0, 0, 1440]),
        ("escalated_1m_unknown", [1, 2, 0, 0, 0, 1440]),
        ("adapter_gap_live", [1000, 1, 0, 0, 0, 1440]),
        ("adapter_gap_with_other_blocker", [300, 1, 0, 0, 1, 1440]),
        ("imminent_suppressed_by_any_live", [1000, 0, 0, 0, 1, 1440]),
        ("escalated_suppressed_by_any_live", [300, 0, 0, 0, 1, 1440]),
        ("missed_exact_zero_recordable", [0, 0, 0, 0, 0, 1440]),
        ("missed_48h_boundary_recordable", [-2880, 1, 0, 0, 1, 1440]),
        ("missed_past_48h_unrecordable", [-2881, 0, 0, 0, 0, 1440]),
        ("missed_7d_boundary_unrecordable", [-10080, 2, 0, 0, 0, 1440]),
        ("stage_already_recorded_skip", [300, 1, 1, 0, 0, 1440]),
        ("category_already_live_skip", [-100, 0, 0, 1, 1, 1440]),
        ("custom_lead_window_ok", [3000, 0, 0, 0, 0, 3600]),
    ]

    py_script = """
import json, sys
from datetime import UTC, datetime, timedelta
sys.path.insert(0, sys.argv[1])
import tender_submission_deadline_watchdog as w
STAGE_MAP = {"imminent": 1, "adapter-gap": 2, "escalated-12h": 3, "missed": 4}
SEV_MAP = {"HIGH": 1, "CRITICAL": 2}
HOST_MAP = {0: "https://metal-it.ru/t/1", 1: "https://b2b-center.ru/t/1", 2: "https://unknown.example/t/1"}
now = datetime(2026, 12, 23, 12, 0, tzinfo=UTC)
data = json.loads(sys.stdin.read())
out = []
for c in data:
    rem, adapter, stage_rec, cat_live, any_live, lead = c["args"]
    due = (now + timedelta(minutes=rem)).isoformat()
    ob_key = "obl-123456789012"
    ob = {
        "obligation_key": ob_key,
        "case_key": "case-1",
        "title": "Test Tender",
        "due_at": due,
        "status": "OPEN",
        "priority": "HIGH",
        "metadata_json": json.dumps({"source_url": HOST_MAP[adapter]}),
    }
    if rem <= 0:
        st_name = "missed"
    elif adapter == 1:
        st_name = "adapter-gap"
    elif rem <= 720:
        st_name = "escalated-12h"
    else:
        st_name = "imminent"
    cat = w.CATEGORY_CAPABILITY if st_name == "adapter-gap" else w.CATEGORY_DEADLINE
    blockers = []
    if stage_rec:
        blockers.append({"obligation_key": ob_key, "status": "OPEN", "blocker_key": "b-fp", "category": "OTHER", "fingerprint": f"{w.FINGERPRINT_PREFIX}{st_name}-{ob_key[-12:]}"})
    if cat_live:
        blockers.append({"obligation_key": ob_key, "status": "OPEN", "blocker_key": "b-cat", "category": cat, "fingerprint": "manual-1"})
    elif any_live:
        blockers.append({"obligation_key": ob_key, "status": "OPEN", "blocker_key": "b-other", "category": "UNRELATED_BLOCKER", "fingerprint": "manual-2"})
    alerts = w.plan_alerts([ob], blockers, now=now, lead=timedelta(minutes=lead))
    if not alerts:
        out.append({"stage": 0, "severity": 0, "flags": 0})
    else:
        a = alerts[0]
        fl = 0
        if a["recordable"]: fl |= 1
        if a["owner_actor_key"] == w.OWNER_ACTOR_KEY: fl |= 2
        if a["category"] == w.CATEGORY_CAPABILITY: fl |= 4
        if a["retry_after"] == w._iso(now + w.RETRY_MISSED): fl |= 8
        if a["classification"] == "PERMISSION_REQUIRED": fl |= 16
        out.append({"stage": STAGE_MAP[a["state"]], "severity": SEV_MAP[a["severity"]], "flags": fl})
print(json.dumps(out))
"""
    proc = subprocess.run(
        ["python3", "-c", py_script, TENDER_PY_DIR],
        input=json.dumps([{"label": lbl, "args": args} for lbl, args in cases]),
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
    )
    assert proc.returncode == 0, f"watchdog python oracle failed: {proc.stderr}"
    exp = json.loads(proc.stdout)

    passed = 0
    for i, (lbl, args) in enumerate(cases):
        assert run_elf("watchdog_stage", args) == exp[i]["stage"], f"stage[{lbl}]"
        assert run_elf("watchdog_severity", args) == exp[i]["severity"], f"severity[{lbl}]"
        assert run_elf("watchdog_flags", args) == exp[i]["flags"], f"flags[{lbl}]"
        passed += 3

    bad = [
        ("watchdog_stage", []),
        ("watchdog_stage", [100, 0, 0, 0, 0]),
        ("watchdog_severity", []),
        ("watchdog_severity", [100, 0]),
        ("watchdog_flags", []),
        ("watchdog_flags", [100]),
        ("watchdog_stage", [-20161, 0, 0, 0, 0, 1440]),
        ("watchdog_stage", [20161, 0, 0, 0, 0, 1440]),
        ("watchdog_stage", [100, -1, 0, 0, 0, 1440]),
        ("watchdog_stage", [100, 3, 0, 0, 0, 1440]),
        ("watchdog_stage", [100, 0, 2, 0, 0, 1440]),
        ("watchdog_stage", [100, 0, 0, -1, 0, 1440]),
        ("watchdog_stage", [100, 0, 0, 0, 2, 1440]),
        ("watchdog_stage", [100, 0, 0, 0, 0, 0]),
        ("watchdog_stage", [100, 0, 0, 0, 0, 10081]),
        ("watchdog_severity", [100, 3, 0, 0, 0, 1440]),
        ("watchdog_flags", [100, 0, 0, 0, 0, 0]),
        ("watchdog_flags", [25000, 0, 0, 0, 0, 1440]),
    ]
    for cmd, args in bad:
        assert run_elf(cmd, args) == -1, f"expected -1 for {cmd}({args})"
    return passed, len(bad)


def verify_malformed():
    payloads = [
        b"",
        b"\x01\x02\x03",
        struct.pack("<q", -1),
        struct.pack("<q", 61) + b"\x00" * 244,
        struct.pack("<q", 4) + b"\x00" * 8,
    ]
    for p in payloads:
        rc, out, _ = run_elf_raw("apl_status_control_class", p)
        assert rc == 0 and len(out) == 8 and struct.unpack("<q", out)[0] == -1
    return len(payloads)


def main():
    cli_ok = verify_cli()
    apl_ok, apl_bad = verify_apl()
    esf_ok, esf_bad = verify_esf()
    wd_ok, wd_bad = verify_watchdog()
    mal_ok = verify_malformed()
    total = cli_ok + apl_ok + apl_bad + esf_ok + esf_bad + wd_ok + wd_bad + mal_ok
    print(
        f"PARITY_OK total={total}/{total} "
        f"cli={cli_ok} apl={apl_ok}+{apl_bad} esf={esf_ok}+{esf_bad} "
        f"watchdog={wd_ok}+{wd_bad} malformed={mal_ok}"
    )


if __name__ == "__main__":
    main()
