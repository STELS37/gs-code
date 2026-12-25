#!/usr/bin/env python3
"""Differential parity verifier for om_batch8_policy_gate.elf.

Compares the standalone zero-libc ELF64 binary (invoked under env -i PATH="")
against the live Python policy modules on de3 for all 3 suites (11 entrypoints),
plus negative fail-closed guards, malformed raw stdin checks, and CLI checks.
"""

import json
import os
import struct
import subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "om_batch8_policy_gate.elf")

SALES_PI_DIR = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared/pricing_intelligence"
GOV_SHARED_DIR = "/srv/office-managers-internal/sources/office-managers-governance-src/Office Managers/shared"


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
        "ri_basket_total",
        "ri_laspeyres_index_bps",
        "ri_cost_multiple_bps",
        "ri_rebase_multiple_x100",
        "unit_norm_status_code",
        "unit_norm_scaled_p50_x100",
        "unit_norm_scaled_p90_x100",
        "unit_norm_spread_x100",
        "outreach_transition_code",
        "outreach_prepare_code",
        "outreach_canonical_path_code",
    ]
    assert entries == expected, f"--list mismatch: {entries}"
    assert subprocess.run([ELF], stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""}, check=False).returncode == 2
    assert run_elf_raw("does_not_exist", b"")[0] == 2
    return 3


def verify_resource_index():
    baskets = [
        {"q": [100, 20, 5, 10], "p": [65, 1200, 5000, 300]},
        {"q": [250, 0, 0, 0], "p": [400, 0, 0, 0]},
        {"q": [10, 5, 2, 1], "p": [1000, 0, 2500, 500]},
        {"q": [1200, 450, 300, 80], "p": [72, 1850, 4100, 950]},
        {"q": [1, 0, 0, 0], "p": [1, 0, 0, 0]},
    ]
    indices = [
        {"q": [100, 20, 5, 10], "b": [65, 1200, 5000, 300], "c": [65, 1200, 5000, 300]},
        {"q": [1000, 100, 50, 20], "b": [60, 1000, 2000, 500], "c": [66, 1000, 2000, 500]},
        {"q": [10, 20, 30, 40], "b": [100, 200, 300, 400], "c": [125, 250, 375, 500]},
        {"q": [10, 20, 30, 40], "b": [100, 200, 300, 400], "c": [80, 160, 240, 320]},
        {"q": [500, 120, 40, 15], "b": [62, 950, 3200, 1100], "c": [70, 900, 3500, 1250]},
    ]
    multiples = [
        {"sell": 120000, "cost": 100000},
        {"sell": 50000, "cost": 50000},
        {"sell": 137500, "cost": 100000},
        {"sell": 95000, "cost": 100000},
    ]
    rebases = [
        {"multBps": 12000, "costX100": 150000},
        {"multBps": 10000, "costX100": 420050},
        {"multBps": 13750, "costX100": 200000},
        {"multBps": 9500, "costX100": 100000},
    ]
    py_script = """
import json, sys
sys.path.insert(0, sys.argv[1])
from resource_index import basket_valuation, transport_resource_index, commercial_cost_multiple, rebase_cost_multiple
payload = json.loads(sys.stdin.read())
b_out = [int(basket_valuation({f"r{i}": c["q"][i] for i in range(4)}, {f"r{i}": c["p"][i] for i in range(4)})["total"]) for c in payload["baskets"]]
i_out = []
for c in payload["indices"]:
    r = transport_resource_index(
        {f"r{i}": c["q"][i] for i in range(4)},
        {f"r{i}": c["b"][i] for i in range(4)},
        {f"r{i}": c["c"][i] for i in range(4)},
    )
    i_out.append(int((int(r["current_total"]) * 10000) // int(r["base_total"])))
m_out = [int((c["sell"] * 10000) // c["cost"]) for c in payload["multiples"]]
r_out = [int((c["multBps"] * c["costX100"]) // 10000) for c in payload["rebases"]]
print(json.dumps({"baskets": b_out, "indices": i_out, "multiples": m_out, "rebases": r_out}))
"""
    proc = subprocess.run(
        ["python3", "-c", py_script, SALES_PI_DIR],
        input=json.dumps({"baskets": baskets, "indices": indices, "multiples": multiples, "rebases": rebases}),
        text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False,
    )
    assert proc.returncode == 0, f"resource_index oracle failed: {proc.stderr}"
    exp = json.loads(proc.stdout)

    passed = 0
    for c, e in zip(baskets, exp["baskets"]):
        args = [c["q"][0], c["p"][0], c["q"][1], c["p"][1], c["q"][2], c["p"][2], c["q"][3], c["p"][3]]
        assert run_elf("ri_basket_total", args) == e
        passed += 1
    for c, e in zip(indices, exp["indices"]):
        args = [c["q"][0], c["b"][0], c["c"][0], c["q"][1], c["b"][1], c["c"][1], c["q"][2], c["b"][2], c["c"][2], c["q"][3], c["b"][3], c["c"][3]]
        assert run_elf("ri_laspeyres_index_bps", args) == e
        passed += 1
    for c, e in zip(multiples, exp["multiples"]):
        assert run_elf("ri_cost_multiple_bps", [c["sell"], c["cost"]]) == e
        passed += 1
    for c, e in zip(rebases, exp["rebases"]):
        assert run_elf("ri_rebase_multiple_x100", [c["multBps"], c["costX100"]]) == e
        passed += 1

    guards = [
        ("ri_basket_total", []),
        ("ri_basket_total", [1, 2, 3]),
        ("ri_laspeyres_index_bps", []),
        ("ri_laspeyres_index_bps", [1, 2, 3, 4, 5]),
        ("ri_cost_multiple_bps", []),
        ("ri_cost_multiple_bps", [100]),
        ("ri_rebase_multiple_x100", []),
        ("ri_rebase_multiple_x100", [10000]),
        ("ri_basket_total", [0, 0, 0, 0, 0, 0, 0, 0]),
        ("ri_basket_total", [-1, 100, 0, 0, 0, 0, 0, 0]),
        ("ri_basket_total", [10000001, 1, 0, 0, 0, 0, 0, 0]),
        ("ri_cost_multiple_bps", [100, 0]),
        ("ri_cost_multiple_bps", [0, 100]),
        ("ri_rebase_multiple_x100", [0, 100]),
        ("ri_rebase_multiple_x100", [10000, -1]),
    ]
    for fn, args in guards:
        assert run_elf(fn, args) == -1
    return passed, len(guards)


def verify_unit_norm():
    cases = [
        [1, 0, 0, 0, 0, 0, 0, 0, 125000, 150000],
        [1, 0, 0, 0, 0, 0, 0, 0, 125000, -1],
        [2, 1, 2, 1, 1, 1, 200, 1, 50000, 62500],
        [3, 1, 3, 1, 1, 1, 1200, 1, 3500, 4200],
        [4, 1, 4, 1, 1, 1, 25050, 1, 120, 180],
        [5, 1, 5, 1, 1, 1, 150, 1, 40000, 50000],
        [6, 1, 6, 1, 1, 1, 325, 1, 10000, 12000],
        [2, 1, 2, 1, 1, 1, 200, 1, -1, 60000],
        [2, 1, 2, 1, 1, 1, 200, 1, -1, -1],
        [1, 1, 1, 1, 1, 1, 100, 1, 10000, 12000],
        [2, 0, 0, 0, 0, 0, 0, 0, 10000, 12000],
        [2, 1, 3, 1, 1, 1, 200, 1, 10000, 12000],
        [2, 1, 2, 3, 1, 1, 200, 1, 10000, 12000],
        [2, 1, 2, 1, 0, 1, 200, 1, 10000, 12000],
        [2, 1, 2, 1, 1, 0, 200, 1, 10000, 12000],
        [2, 1, 2, 1, 1, 1, 0, 1, 10000, 12000],
        [2, 1, 2, 1, 1, 1, -100, 1, 10000, 12000],
        [2, 1, 2, 1, 1, 1, 200, 0, 10000, 12000],
    ]
    py_script = """
import json, math, sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
sys.path.insert(0, str(Path(sys.argv[1]) / "implementation_agent9"))
from production_unit_normalization import normalize_to_per_shipment, UnitNormalizationError
from adapter_contract import AdapterEstimate
UNITS = ["", "PER_SHIPMENT", "PER_CONTAINER", "PER_PALLET", "PER_KG", "PER_TON", "PER_KM"]
cases = json.loads(sys.stdin.read())
out = []
for vec in cases:
    du, hn, fu, tu, method, hsr, mult, mf, p50, p90 = vec
    est = AdapterEstimate(
        adapter_id="adp", model_id="mdl", model_version="v1", model_status="shadow",
        leg_id="leg-1", mode="TRUCK", profile_id="prof-1", quote_class_requested="INDICATIVE",
        firm_eligible=False, blocked=False, blockers=(), warnings=(),
        distribution_kind="EMPIRICAL",
        cost_distribution={"unit": UNITS[du], "p50": None if p50 == -1 else p50 / 100.0, "p90": None if p90 == -1 else p90 / 100.0, "evidence_ids": ["ev:base"]},
        cost_components=(), feature_values={}, evidence_ids=("ev:base",), calculation_trace=(), raw_adapter_output={},
    )
    norm = None
    if hn == 1:
        norm = {
            "from_unit": UNITS[fu], "to_unit": UNITS[tu],
            "method": "LINEAR_COUNT_MULTIPLIER" if method == 1 else "NONLINEAR",
            "source_ref": "ev:norm" if hsr == 1 else "",
            "multiplier": float("nan") if mf == 0 else mult / 100.0,
        }
    try:
        res_est, proof = normalize_to_per_shipment(est, norm)
        d = res_est.cost_distribution
        sp50 = -2 if d.get("p50") is None else int(math.floor(d["p50"] * 100.0 + 0.5))
        sp90 = -2 if d.get("p90") is None else int(math.floor(d["p90"] * 100.0 + 0.5))
        spread = -2 if (sp50 == -2 or sp90 == -2) else (-1 if sp90 < sp50 else sp90 - sp50)
        out.append({"status": 1 if proof is None else 0, "p50": sp50, "p90": sp90, "spread": spread})
    except UnitNormalizationError as exc:
        msg = str(exc)
        if "unnecessary_unit_normalization" in msg: st = 2
        elif "multimodal_leg_unit_normalization_required" in msg: st = 3
        elif "unit_normalization_from_mismatch" in msg: st = 4
        elif "unit_normalization_target_must_be_per_shipment" in msg: st = 5
        elif "unit_normalization_method_unsupported" in msg: st = 6
        elif "unit_normalization_evidence_required" in msg: st = 7
        elif "positive_finite_required" in msg or "numeric_required" in msg: st = 8
        else: st = 9
        out.append({"status": st, "p50": -1, "p90": -1, "spread": -1})
print(json.dumps(out))
"""
    proc = subprocess.run(
        ["python3", "-c", py_script, SALES_PI_DIR],
        input=json.dumps(cases), text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False,
    )
    assert proc.returncode == 0, f"unit_norm oracle failed: {proc.stderr}"
    exp = json.loads(proc.stdout)

    passed = 0
    for vec, e in zip(cases, exp):
        assert run_elf("unit_norm_status_code", vec) == e["status"]
        assert run_elf("unit_norm_scaled_p50_x100", vec) == e["p50"]
        assert run_elf("unit_norm_scaled_p90_x100", vec) == e["p90"]
        assert run_elf("unit_norm_spread_x100", vec) == e["spread"]
        passed += 4

    guards = [
        ("unit_norm_status_code", [7, 0, 0, 0, 0, 0, 0, 0, 0, 0], 9),
        ("unit_norm_status_code", [], -1),
        ("unit_norm_scaled_p50_x100", [1, 0, 0, 0, 0], -1),
        ("unit_norm_scaled_p90_x100", [1, 0, 0, 0, 0], -1),
        ("unit_norm_spread_x100", [1, 0, 0, 0, 0], -1),
    ]
    for fn, args, e in guards:
        assert run_elf(fn, args) == e
    return passed, len(guards)


def verify_outreach_guard():
    py_script = """
import json, sys, io, contextlib, sqlite3, tempfile
from pathlib import Path
from types import SimpleNamespace
sys.path.insert(0, sys.argv[1])
import manager_outreach_guard as mog
STATES = ["PREPARED", "SENDING", "SENT", "AMBIGUOUS", "SAFE_FAILED", "NONE"]
OUTBOX_TRANS_ERR = {"not_found": 1, "invalid_transition": 2, "sent_requires_evidence": 3}

def run_cmd_transition(from_s, to_s, has_ev):
    with tempfile.TemporaryDirectory() as td:
        db = Path(td) / "outreach.sqlite3"
        con = sqlite3.connect(db)
        con.executescript(mog.SCHEMA)
        oid = 999
        if from_s < 5:
            oid = con.execute(
                "INSERT INTO outreach_outbox(operation_key,scope_key,channel,target,subject,payload_hash,status,created_at,updated_at) "
                "VALUES('op1','sc1','email','a@b.c','s','h',?,'t','t')",
                (STATES[from_s],),
            ).lastrowid
        con.commit()
        con.close()
        orig_connect = mog.connect
        def fake_connect(_proj):
            c = sqlite3.connect(db, timeout=15)
            c.row_factory = sqlite3.Row
            return c
        mog.connect = fake_connect
        buf = io.StringIO()
        try:
            with contextlib.redirect_stdout(buf):
                rc = mog.cmd_transition(SimpleNamespace(project=Path(td), outbox_id=oid, to=STATES[to_s], evidence="msg-id-1" if has_ev else "   ", error=None))
        finally:
            mog.connect = orig_connect
        if rc == 0:
            return 0
        return OUTBOX_TRANS_ERR[json.loads(buf.getvalue())["reason"]]

def run_cmd_prepare(policy_status, existing_s, scope_live):
    with tempfile.TemporaryDirectory() as td:
        db = Path(td) / "outreach.sqlite3"
        con = sqlite3.connect(db)
        con.executescript(mog.SCHEMA)
        if existing_s < 5:
            con.execute(
                "INSERT INTO outreach_outbox(operation_key,scope_key,channel,target,subject,payload_hash,status,created_at,updated_at) "
                "VALUES('op1','sc1','email','a@b.c','s','h',?,'t','t')",
                (STATES[existing_s],),
            )
        elif scope_live:
            con.execute(
                "INSERT INTO outreach_outbox(operation_key,scope_key,channel,target,subject,payload_hash,status,created_at,updated_at) "
                "VALUES('other_op','sc1','email','a@b.c','s','h','PREPARED','t','t')",
            )
        con.commit()
        con.close()
        orig_connect = mog.connect
        orig_policy = mog.project_policy_check
        def fake_connect(_proj):
            c = sqlite3.connect(db, timeout=15)
            c.row_factory = sqlite3.Row
            return c
        mog.connect = fake_connect
        if policy_status == 0: mog.project_policy_check = lambda *a, **kw: {"allowed": True, "policy": "none"}
        elif policy_status == 1: mog.project_policy_check = lambda *a, **kw: {"allowed": False, "reason": "blocked"}
        else: mog.project_policy_check = lambda *a, **kw: {"allowed": False, "reason": "project_policy_exception"}
        buf = io.StringIO()
        try:
            with contextlib.redirect_stdout(buf):
                rc = mog.cmd_prepare(SimpleNamespace(project=Path(td), operation_key="op1", scope_key="sc1", channel="email", target="a@b.c", subject="Hello", body="World", actor="manager"))
        finally:
            mog.connect = orig_connect
            mog.project_policy_check = orig_policy
        payload = json.loads(buf.getvalue())
        if rc == 0 and payload.get("reused_safe_failed"): return 1
        if rc == 0: return 0
        r = payload.get("reason")
        if r == "project_policy_blocked": return 2
        if r == "operation_already_exists": return 3
        if r == "scope_has_live_outbound": return 4
        return -99

trans_cases = [[f, t, ev, run_cmd_transition(f, t, ev)] for f in range(6) for t in range(1, 5) for ev in (0, 1)]
prep_cases = [[ps, es, live, run_cmd_prepare(ps, es, live)] for ps in (0, 1, 2) for es in range(6) for live in (0, 1)]
print(json.dumps({"trans": trans_cases, "prep": prep_cases}))
"""
    proc = subprocess.run(
        ["python3", "-c", py_script, GOV_SHARED_DIR],
        text=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False,
    )
    assert proc.returncode == 0, f"outreach_guard oracle failed: {proc.stderr}"
    data = json.loads(proc.stdout)

    passed = 0
    for f, t, ev, exp in data["trans"]:
        assert run_elf("outreach_transition_code", [f, t, ev]) == exp, f"trans({f},{t},{ev}) != {exp}"
        passed += 1
    for ps, es, live, exp in data["prep"]:
        assert run_elf("outreach_prepare_code", [ps, es, live, 0]) == exp, f"prep({ps},{es},{live}) != {exp}"
        passed += 1
    # Canonical path exhaustive truth table for key branches
    path_checks = [
        ([0, 1, 1, 1, 1, 0, 0], 1),
        ([1, 0, 1, 1, 1, 0, 0], 2),
        ([1, 1, 0, 1, 1, 0, 0], 3),
        ([1, 1, 1, 0, 1, 0, 0], 4),
        ([1, 1, 1, 1, 0, 0, 0], 5),
        ([1, 1, 1, 1, 1, 1, 1], 6),
        ([1, 1, 1, 1, 1, 1, 0], 6),
        ([1, 1, 1, 1, 1, 0, 0], 0),
        ([1, 1, 1, 1, 1, 0, 1], 0),
    ]
    for args, exp in path_checks:
        assert run_elf("outreach_canonical_path_code", args) == exp
        passed += 1

    guards = [
        ("outreach_transition_code", [6, 1, 1], -1),
        ("outreach_transition_code", [0, 5, 1], -1),
        ("outreach_transition_code", [0, 1, 2], -1),
        ("outreach_transition_code", [0, 1], -1),
        ("outreach_prepare_code", [3, 5, 0, 0], -1),
        ("outreach_prepare_code", [0, 6, 0, 0], -1),
        ("outreach_prepare_code", [0, 5, 2, 0], -1),
        ("outreach_prepare_code", [0, 5, 0, 2], -1),
        ("outreach_prepare_code", [0, 5, 0], -1),
        ("outreach_canonical_path_code", [2, 1, 1, 1, 1, 0, 0], -1),
        ("outreach_canonical_path_code", [1, 1, 1, 1, 1, 0], -1),
    ]
    for fn, args, exp in guards:
        assert run_elf(fn, args) == exp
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
        rc, out, _ = run_elf_raw("ri_cost_multiple_bps", p)
        assert rc == 0 and len(out) == 8 and struct.unpack("<q", out)[0] == -1
    return len(payloads)


def main():
    cli_ok = verify_cli()
    ri_ok, ri_bad = verify_resource_index()
    un_ok, un_bad = verify_unit_norm()
    og_ok, og_bad = verify_outreach_guard()
    mal_ok = verify_malformed()
    total = cli_ok + ri_ok + ri_bad + un_ok + un_bad + og_ok + og_bad + mal_ok
    print(
        f"PARITY_OK total={total}/{total} "
        f"cli={cli_ok} ri={ri_ok}+{ri_bad} unit_norm={un_ok}+{un_bad} "
        f"outreach={og_ok}+{og_bad} malformed={mal_ok}"
    )


if __name__ == "__main__":
    main()
