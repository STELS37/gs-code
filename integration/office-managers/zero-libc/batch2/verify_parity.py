#!/usr/bin/env python3
import hashlib
import json
import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "om_batch2_policy_gate.elf")

INBOUND_PY_DIR = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/Dump Truck Sales/src"
PROVIDER_PY_DIR = "/opt/logistics-manager-topology/current/Office Managers/Logistics Managers/shared/engine/src"
OPPORTUNITY_PY_DIR = "/srv/office-managers-internal/sources/sales-manager-runtime-src/Office Managers/Sales Managers/shared"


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

    # 0. --list check & unknown command check
    r_list = subprocess.run([ELF, "--list"], capture_output=True, env={"PATH": ""})
    assert r_list.returncode == 0
    cmds = [line.strip() for line in r_list.stdout.decode().splitlines() if line.strip()]
    assert len(cmds) == 10, f"expected 10 cmds, got {len(cmds)}"
    r_bad = subprocess.run([ELF, "no_such_cmd"], capture_output=True, env={"PATH": ""})
    assert r_bad.returncode == 2
    passed += 2

    # 1. inbound-policy live Python parity
    sys.path.insert(0, INBOUND_PY_DIR)
    from inbound_policy import NON_RESPONSE_INBOUND_OUTCOMES, response_required
    assert len(NON_RESPONSE_INBOUND_OUTCOMES) == 10
    outcome_cases = [
        (0, "", 0),
        (1, "AUTO_REPLY_ROUTED", 1),
        (2, "delivery_bounced", 1),
        (3, "  OFFICIAL_LETTER_REGISTERED_ROUTED_TO_MTO  ", 1),
        (4, "CLIENT_ROUTED_TO_GENERAL_CONTRACTOR", 1),
        (5, "PROCUREMENT_ROUTING_CONFIRMED", 1),
        (6, "ROUTING_SOURCE_NO_INFO", 1),
        (7, "ACKNOWLEDGED_COMMITMENT", 2),
        (8, "CONTACT_NAME_CORRECTED_NO_REPLY", 2),
        (9, "CLIENT_OFFER_ACKNOWLEDGED_NO_REPLY", 2),
        (10, "FORMAL_LETTER_REGISTERED", 1),
        (11, "CLIENT_QUESTION", 3),
        (12, "QUOTE_REQUEST", 3),
        (13, "PRICE_COUNTER", 3),
        (1000, "NEW_URGENT_ESCALATION", 3),
    ]
    for code, text, exp_cat in outcome_cases:
        py_req = 1 if response_required(text) else 0
        assert run_elf("inbound_response_required", [code]) == py_req
        assert run_elf("inbound_outcome_category", [code]) == exp_cat
        assert run_elf("inbound_sla_debt_delta", [code, 0]) == py_req
        assert run_elf("inbound_sla_debt_delta", [code, 1]) == 0
        passed += 4

    inbound_bad = [
        ("inbound_response_required", []),
        ("inbound_outcome_category", []),
        ("inbound_sla_debt_delta", []),
        ("inbound_sla_debt_delta", [1]),
        ("inbound_response_required", [-1]),
        ("inbound_response_required", [1001]),
        ("inbound_outcome_category", [-5]),
        ("inbound_outcome_category", [1001]),
        ("inbound_sla_debt_delta", [-1, 0]),
        ("inbound_sla_debt_delta", [5, 2]),
        ("inbound_sla_debt_delta", [5, -1]),
    ]
    for cmd, args in inbound_bad:
        assert run_elf(cmd, args) == -1
        passed += 1

    # 2. provider-ref-policy live Python parity
    sys.path.insert(0, PROVIDER_PY_DIR)
    from provider_ref_policy import is_browser_messenger_ref, canonical_runtime_ref, ProviderRefPolicyError
    ch_code_by_name = {"UNKNOWN": 0, "TELEGRAM": 1, "WHATSAPP": 2, "MAX": 3, "EMAIL": 4, "OTHER": 5}
    provider_cases = [
        ("", "", [0, 0, 0, 0]),
        ("telegram", "   \t  ", [0, 0, 1, 0]),
        ("whatsapp", "", [0, 1, 2, 1]),
        ("telegram", "https://web.telegram.org/k/#@carrier", [1, 1, 1, 0]),
        ("TELEGRAM", "WEB.TELEGRAM.ORG/a/#123", [1, 1, 1, 1]),
        ("whatsapp", "https://web.whatsapp.com/send?phone=79001112233", [1, 2, 2, 0]),
        ("", "https://web.max.ru/chat/99", [1, 3, 0, 0]),
        ("max", "https://web.max.ru/chat/42", [1, 3, 3, 1]),
        ("email", "mailto:ops@carrier.example", [1, 0, 4, 1]),
        ("telegram", "tg:user:123456", [1, 0, 1, 1]),
        ("other", "legacy:opaque:7788", [1, 0, 5, 0]),
        ("", "opaque-id-1", [1, 0, 0, 0]),
    ]
    for ch, val, args in provider_cases:
        is_b = 1 if is_browser_messenger_ref(val) else 0
        try:
            res = canonical_runtime_ref(ch, val)
            dec = 0 if res == "" else 1
            err_ch = None
        except ProviderRefPolicyError as exc:
            dec = 2
            msg = str(exc)
            err_ch = msg.split(":", 1)[1] if ":" in msg else "UNKNOWN"
        exp_code = (32 + ch_code_by_name[err_ch]) if dec == 2 else (dec * 16 + args[2])
        assert run_elf("provider_is_browser_ref", args) == is_b
        assert run_elf("provider_canonical_ref_decision", args) == dec
        assert run_elf("provider_canonical_ref_code", args) == exp_code
        passed += 3

    provider_bad = [
        ("provider_is_browser_ref", []),
        ("provider_is_browser_ref", [1, 1, 1]),
        ("provider_canonical_ref_decision", []),
        ("provider_canonical_ref_decision", [1, 0]),
        ("provider_canonical_ref_code", []),
        ("provider_canonical_ref_code", [1]),
        ("provider_is_browser_ref", [-1, 0, 0, 0]),
        ("provider_is_browser_ref", [2, 0, 0, 0]),
        ("provider_is_browser_ref", [1, -1, 0, 0]),
        ("provider_is_browser_ref", [1, 4, 0, 0]),
        ("provider_canonical_ref_decision", [1, 1, -1, 0]),
        ("provider_canonical_ref_decision", [1, 1, 6, 0]),
        ("provider_canonical_ref_decision", [1, 1, 1, -1]),
        ("provider_canonical_ref_decision", [1, 1, 1, 2]),
        ("provider_canonical_ref_code", [1, 5, 1, 0]),
        ("provider_canonical_ref_code", [1, 1, 9, 0]),
        ("provider_canonical_ref_code", [0, 0, 0, 7]),
    ]
    for cmd, args in provider_bad:
        assert run_elf(cmd, args) == -1
        passed += 1

    # 3. opportunity-policy live Python parity
    sys.path.insert(0, OPPORTUNITY_PY_DIR)
    from opportunity_policy import (
        NON_ACTIVE_STATUSES,
        READINESS_FROZEN_STATUSES,
        EXTERNAL_OUTREACH_ALLOWED_STATUSES,
        is_active,
        may_auto_reconcile_readiness,
        is_pricing_demand_outcome,
        is_pricing_demand_pause_outcome,
    )
    assert len(NON_ACTIVE_STATUSES) == 8
    assert len(READINESS_FROZEN_STATUSES) == 9
    assert len(EXTERNAL_OUTREACH_ALLOWED_STATUSES) == 9
    assert is_pricing_demand_outcome("quote_request")
    assert is_pricing_demand_pause_outcome("need_expired")
    status_cases = [
        (0, ""),
        (1, "CLOSED"),
        (2, "WON"),
        (3, "lost"),
        (4, "  CANCELLED  "),
        (5, "DISQUALIFIED"),
        (6, "REJECTED_BY_GATE"),
        (7, "INTELLIGENCE_ONLY"),
        (8, "TRANSFERRED_OTHER_OWNER"),
        (9, "STRATEGIC_DEVELOPMENT"),
        (10, "OUTREACH_SENT"),
        (11, "REPLIED"),
        (12, "DISCOVERY"),
        (13, "COMMERCIAL_TERMS"),
        (14, "PRICE_CONFIRMED"),
        (15, "ANALYTICS"),
        (16, "NEGOTIATION"),
        (17, "CONTRACTING"),
        (18, "READY_OUTREACH"),
        (19, "QUALIFIED"),
        (1000, "CONTACTED"),
    ]
    for code, text in status_cases:
        s = text.strip().upper()
        assert run_elf("opportunity_is_active", [code]) == (1 if is_active(text) else 0)
        assert run_elf("opportunity_may_reconcile_readiness", [code]) == (1 if may_auto_reconcile_readiness(text) else 0)
        assert run_elf("opportunity_outreach_allowed", [code]) == (1 if s in EXTERNAL_OUTREACH_ALLOWED_STATUSES else 0)
        passed += 3

    for prev, cat, exp in [(0, 0, 0), (1, 0, 1), (0, 1, 1), (1, 1, 1), (0, 2, 0), (1, 2, 0)]:
        assert run_elf("opportunity_demand_transition", [prev, cat]) == exp
        passed += 1

    opp_bad = [
        ("opportunity_is_active", []),
        ("opportunity_is_active", [-1]),
        ("opportunity_is_active", [1001]),
        ("opportunity_may_reconcile_readiness", []),
        ("opportunity_may_reconcile_readiness", [-5]),
        ("opportunity_may_reconcile_readiness", [1001]),
        ("opportunity_outreach_allowed", []),
        ("opportunity_outreach_allowed", [-1]),
        ("opportunity_outreach_allowed", [1001]),
        ("opportunity_demand_transition", []),
        ("opportunity_demand_transition", [0]),
        ("opportunity_demand_transition", [-1, 0]),
        ("opportunity_demand_transition", [2, 0]),
        ("opportunity_demand_transition", [0, -1]),
        ("opportunity_demand_transition", [0, 3]),
    ]
    for cmd, args in opp_bad:
        assert run_elf(cmd, args) == -1
        passed += 1

    # 4. Raw malformed / truncated stdin buffers fail closed with -1
    assert run_elf_raw("inbound_response_required", b"") == -1
    assert run_elf_raw("inbound_response_required", b"\x01\x02\x03") == -1
    assert run_elf_raw("provider_canonical_ref_code", struct.pack("<q", 4) + b"\x00\x01") == -1
    assert run_elf_raw("opportunity_is_active", struct.pack("<q", -1)) == -1
    assert run_elf_raw("opportunity_is_active", struct.pack("<q", 999)) == -1
    passed += 5

    # 5. Determinism double-run check
    h1 = hashlib.sha256(open(ELF, "rb").read()).hexdigest()
    assert os.path.getsize(ELF) > 0
    r1 = subprocess.run([ELF, "provider_canonical_ref_code"], input=pack_s32([1, 1, 1, 0]), capture_output=True, env={"PATH": ""})
    r2 = subprocess.run([ELF, "provider_canonical_ref_code"], input=pack_s32([1, 1, 1, 0]), capture_output=True, env={"PATH": ""})
    assert r1.stdout == r2.stdout == struct.pack("<q", 33)
    passed += 1

    print(json.dumps({
        "ok": True,
        "binary": "om_batch2_policy_gate.elf",
        "bytes": os.path.getsize(ELF),
        "sha256": h1,
        "checks_passed": passed,
        "det": True,
    }, indent=2))


if __name__ == "__main__":
    main()
