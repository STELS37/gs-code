#!/usr/bin/env python3
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import hashlib
import json
import os
import struct
import subprocess
import sys
import tempfile

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "om_batch4_policy_gate.elf")

ALERT_PY_DIR = "/opt/office-internal-managers/current/Office Managers/Tender Specialist/src"
EPC_PY_DIR = "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src"
TARIFF_PY_DIR = "/srv/office-managers-internal/sources/office-internal-managers-src/Office Managers/Tender Specialist/src"
ZERO_SHA = "a" * 64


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
    assert len(cmds) == 12, f"expected 12 cmds, got {len(cmds)}"
    r_bad = subprocess.run([ELF, "no_such_cmd"], capture_output=True, env={"PATH": ""})
    assert r_bad.returncode == 2
    passed += 2

    # 1. tender-session-alert live Python parity (exhaustive 2 * 2 * 9 = 36 cases * 4 = 144 checks)
    sys.path.insert(0, ALERT_PY_DIR)
    import tender_session_alert_consumer as tsac

    STATUS_MAP = {
        0: "",
        1: "AUTHENTICATED",
        2: "AUTH_LOST_SUSPECTED",
        3: "SIGNED_OUT",
        4: "NO_METAL_TABS",
        5: "NO_METAL_DEBUGGER_SOCKET",
        6: "NO_BROWSER_PORT",
        7: "DEVTOOLS_LIST_FAILED",
        8: "WEIRD_UNKNOWN_STATUS",
    }
    DEC_MAP = {"healthy": 0, "degraded": 1, "invalid_report": 2}
    SEV_MAP = {"NORMAL": 1, "HIGH": 2}
    now_alert = datetime(2026, 12, 23, 12, 0, tzinfo=timezone.utc)

    for valid in (0, 1):
        for ok in (0, 1):
            for st in range(9):
                report = None if valid == 0 else {"ok": bool(ok), "metal_it_session_status": STATUS_MAP[st]}
                d = tsac.classify_report(report, now=now_alert)
                argv = tsac.build_blocker_args(d, evidence_ref="capability-state:test", run_id="verify-20a")
                dec = DEC_MAP[d["decision"]]
                if argv is None:
                    sev, flags = 0, 0
                else:
                    sev = SEV_MAP[argv[argv.index("--severity") + 1]]
                    cls_str = argv[argv.index("--classification") + 1]
                    owner = argv[argv.index("--owner-actor") + 1]
                    flags = 1
                    if d.get("kind") == "auth_lost":
                        flags |= 2
                    if owner == tsac.OWNER_ACTOR_KEY:
                        flags |= 4
                    if cls_str == "PERMISSION_REQUIRED":
                        flags |= 8
                    if cls_str == "RETRYABLE_LOCAL":
                        flags |= 16
                retry = 0 if dec == 0 else int(d["retry_minutes"])
                args = [valid, ok, st]
                assert run_elf("session_alert_decision", args) == dec
                assert run_elf("session_alert_severity", args) == sev
                assert run_elf("session_alert_retry_minutes", args) == retry
                assert run_elf("session_alert_flags", args) == flags
                passed += 4

    for cmd, args in [
        ("session_alert_decision", []),
        ("session_alert_decision", [1]),
        ("session_alert_decision", [1, 1]),
        ("session_alert_severity", []),
        ("session_alert_severity", [1, 0]),
        ("session_alert_retry_minutes", []),
        ("session_alert_retry_minutes", [1]),
        ("session_alert_flags", []),
        ("session_alert_flags", [0, 0]),
        ("session_alert_decision", [-1, 0, 1]),
        ("session_alert_decision", [2, 0, 1]),
        ("session_alert_decision", [1, -1, 1]),
        ("session_alert_decision", [1, 2, 1]),
        ("session_alert_decision", [1, 1, -1]),
        ("session_alert_decision", [1, 1, 9]),
        ("session_alert_severity", [1, 1, 99]),
        ("session_alert_retry_minutes", [2, 1, 1]),
        ("session_alert_flags", [1, 2, 2]),
    ]:
        assert run_elf(cmd, args) == -1
        passed += 1

    # 2. email-pool-capacity live Python parity
    sys.path.insert(0, EPC_PY_DIR)
    import email_pool_capacity as epc

    def eval_cap(base, age_x100, ramp):
        with tempfile.NamedTemporaryFile(delete=False) as tf:
            p = tf.name
        try:
            mt = (now_alert - timedelta(hours=age_x100 / 100.0)).timestamp()
            os.utime(p, (mt, mt))
            policy = {"corporate_account_soft_hourly_cap": base, "corporate_account_age_ramp": ramp}
            return epc.effective_account_cap(p, policy, now=now_alert)
        finally:
            os.unlink(p)

    for b, a, m, c in [
        (20, 1200, 2400, 5),
        (20, 2400, 2400, 5),
        (20, 3000, 2400, 5),
        (3, 1200, 2400, 5),
        (0, 1200, 2400, 5),
        (20, 1200, 2400, 0),
        (20, 1200, 0, 5),
    ]:
        exp = eval_cap(b, a, [{"max_age_hours": m / 100.0, "soft_hourly_cap": c}])
        assert run_elf("epc_effective_cap_1", [b, a, m, c]) == exp
        passed += 1

    for b, a, m1, c1, m2, c2, m3, c3 in [
        (30, 1200, 7200, 15, 2400, 5, 16800, 25),
        (30, 2400, 7200, 15, 2400, 5, 16800, 25),
        (30, 7200, 7200, 15, 2400, 5, 16800, 25),
        (30, 20000, 7200, 15, 2400, 5, 16800, 25),
        (10, 5000, 7200, 15, 2400, 5, 16800, 25),
        (0, 1200, 7200, 15, 2400, 5, 16800, 25),
        (30, 1000, 7200, 15, 2400, 0, 16800, 25),
    ]:
        ramp = [
            {"max_age_hours": m1 / 100.0, "soft_hourly_cap": c1},
            {"max_age_hours": m2 / 100.0, "soft_hourly_cap": c2},
            {"max_age_hours": m3 / 100.0, "soft_hourly_cap": c3},
        ]
        exp_cap = eval_cap(b, a, ramp)
        matched = [(m, idx) for idx, (m, c) in enumerate([(m1, c1), (m2, c2), (m3, c3)], 1) if m > 0 and a < m and c > 0]
        matched.sort(key=lambda x: (x[0], x[1]))
        exp_stage = matched[0][1] if matched else 0
        args = [b, a, m1, c1, m2, c2, m3, c3]
        assert run_elf("epc_effective_cap_3", args) == exp_cap
        assert run_elf("epc_effective_cap_stage", args) == exp_stage
        passed += 2

    for h in (-5, 0, 1, 6, 24, 168):
        assert run_elf("epc_window_hours", [h]) == max(1, int(h))
        passed += 1

    for cap, sent in [(20, 0), (20, 7), (20, 20), (20, 25), (0, 5), (50, 12)]:
        assert run_elf("epc_remaining_hourly_headroom", [cap, sent]) == max(0, cap - sent)
        passed += 1

    for cmd, args in [
        ("epc_effective_cap_1", [20, 100, 200]),
        ("epc_effective_cap_1", [-1, 100, 200, 5]),
        ("epc_effective_cap_1", [20, -10, 200, 5]),
        ("epc_effective_cap_3", [20, 100, 200, 5, 300, 10, 400]),
        ("epc_effective_cap_3", [20, 100, 200, -1, 300, 10, 400, 20]),
        ("epc_effective_cap_stage", [20, 100, 200, 5, 300, 10, 400]),
        ("epc_window_hours", []),
        ("epc_window_hours", [200000]),
        ("epc_remaining_hourly_headroom", [20]),
        ("epc_remaining_hourly_headroom", [-1, 5]),
        ("epc_remaining_hourly_headroom", [20, -1]),
    ]:
        assert run_elf(cmd, args) == -1
        passed += 1

    # 3. tender-tariff-revenue live Python parity
    sys.path.insert(0, TARIFF_PY_DIR)
    from tender_tariff_revenue import audit_whole_month_schedule

    for pl, ph, nl, step, rp, rn in [
        (0, 10000, 10100, 100, 5000, 5000),
        (0, 10000, 10100, 100, 5000, 4800),
        (0, 50000, 50100, 100, 12000, 9500),
        (0, 200000, 200100, 100, 8500, 8400),
        (0, 0, 100, 100, 7000, 6500),
        (0, 5000, 5001, 1, 4200, 4200),
        (0, 5000, 5001, 1, 4200, 4100),
        (0, 12345, 12346, 1, 9999, 9500),
        (0, 10000, 10100, 100, 4000, 4100),
        (0, 1000000, 1000001, 1, 15000, 14950),
    ]:
        sched = {
            "basis": "WHOLE_MONTH",
            "quantity_step_tonnes": str(Decimal(step) / Decimal(100)),
            "source_sha256": ZERO_SHA,
            "bands": [
                {"purchase_item_id": "1", "min_tonnes": str(Decimal(pl) / Decimal(100)), "max_tonnes": str(Decimal(ph) / Decimal(100))},
                {"purchase_item_id": "2", "min_tonnes": str(Decimal(nl) / Decimal(100)), "max_tonnes": None},
            ],
        }
        res = audit_whole_month_schedule(sched, {"1": str(rp), "2": str(rn)})
        b = res["boundary_checks"][0]
        exp_st = 4 if b["revenue_cliff"] else 0
        exp_x100 = int(Decimal(b["revenue_drop_rub_ex_vat"]) * 100)
        exp_bp = int(Decimal(b["revenue_drop_pct_of_before"]) * 100)
        args = [pl, ph, nl, step, rp, rn]
        assert run_elf("tariff_check_pair", args) == exp_st
        assert run_elf("tariff_cliff_drop_x100", args) == exp_x100
        assert run_elf("tariff_cliff_drop_bp", args) == exp_bp
        passed += 3

    for args, exp in [
        ([0, 1000, 1050, 50, 5000, 4800], 1),
        ([0, 1050, 1150, 100, 5000, 4800], 1),
        ([500, 100, 200, 100, 5000, 4800], 1),
        ([0, 1000, 1200, 100, 5000, 4800], 2),
        ([0, 1000, 1000, 100, 5000, 4800], 2),
        ([0, 1000, 1100, 100, 0, 4800], 3),
        ([0, 1000, 1100, 100, 5000, -10], 3),
        ([0, 1000, 1100, 100, 10000001, 4800], 3),
    ]:
        assert run_elf("tariff_check_pair", args) == exp
        assert run_elf("tariff_cliff_drop_x100", args) == -1
        assert run_elf("tariff_cliff_drop_bp", args) == -1
        passed += 3

    # 4. Raw malformed / truncated stdin buffers fail closed
    assert run_elf_raw("session_alert_decision", b"") == -1
    assert run_elf_raw("session_alert_decision", b"\x01\x02\x03") == -1
    assert run_elf_raw("epc_effective_cap_3", struct.pack("<q", 8) + b"\x00\x01") == -1
    assert run_elf_raw("tariff_check_pair", struct.pack("<q", -1)) == -1
    assert run_elf_raw("tariff_check_pair", struct.pack("<q", 999)) == -1
    passed += 5

    # 5. Determinism output check
    h1 = hashlib.sha256(open(ELF, "rb").read()).hexdigest()
    r1 = subprocess.run([ELF, "tariff_cliff_drop_bp"], input=pack_s32([0, 50000, 50100, 100, 12000, 9500]), capture_output=True, env={"PATH": ""})
    r2 = subprocess.run([ELF, "tariff_cliff_drop_bp"], input=pack_s32([0, 50000, 50100, 100, 12000, 9500]), capture_output=True, env={"PATH": ""})
    assert r1.stdout == r2.stdout
    passed += 1

    print(json.dumps({
        "ok": True,
        "binary": "om_batch4_policy_gate.elf",
        "bytes": os.path.getsize(ELF),
        "sha256": h1,
        "checks_passed": passed,
        "det": True,
    }, indent=2))


if __name__ == "__main__":
    main()
