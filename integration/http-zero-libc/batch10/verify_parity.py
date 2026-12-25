#!/usr/bin/env python3
import os
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_gc_batch10_validators.elf")
EMPTY_ENV = {"PATH": ""}

def run(args):
    return subprocess.run([ELF] + [str(a) for a in args], env=EMPTY_ENV, capture_output=True, text=True)

def expect_eq(name, args, expected):
    r = run(args)
    if r.returncode != 0 or r.stdout.strip() != str(expected):
        print(f"FAIL {name}: rc={r.returncode} stdout={r.stdout!r} stderr={r.stderr!r} expected={expected!r}")
        sys.exit(1)

def expect_fail(name, args, rc=2):
    r = run(args)
    if r.returncode != rc:
        print(f"FAIL {name}: rc={r.returncode} expected_rc={rc} stdout={r.stdout!r} stderr={r.stderr!r}")
        sys.exit(1)

def main():
    # 1. dispute-http-errors.gs parity
    conflicts = [
        "APPEAL_ALREADY_RECORDED", "APPEAL_LIMIT_REACHED", "APPEAL_PANEL_TOO_SMALL",
        "APPEAL_REQUIRED", "APPEAL_WINDOW_CLOSED", "APPELLANT_NOT_PARTICIPANT",
        "CASE_BINDING_MISMATCH", "CASE_NOT_FOUND", "CASE_NOT_IN_JURY",
        "CASE_PHASE_CONFLICT", "CASE_VERSION_CONFLICT", "COMMITMENT_ALREADY_RECORDED",
        "COMMITMENT_MISMATCH", "COMMIT_PHASE_CLOSED", "DECISION_CONTEXT_MISMATCH",
        "DECISION_NOT_DERIVABLE", "EVENT_TIME_REGRESSION", "EVENT_TOO_LARGE",
        "FACTS_CONTEXT_MISMATCH", "FINAL_REPLAY_MISMATCH", "JURY_NOT_SETTLEMENT_READY",
        "MISSING_COMMITMENT", "NON_PANEL_JUROR", "OBJECTION_ALREADY_RECORDED",
        "OBJECTION_WINDOW_CLOSED", "OBJECTOR_NOT_PARTICIPANT", "OPERATION_KEY_CONFLICT",
        "OUTCOME_NOT_APPEALABLE", "PRELIMINARY_CONFLICT", "PRELIMINARY_NOT_FOUND",
        "PREVIOUS_ROUND_NOT_TERMINAL", "PRIOR_JURORS_INVALID", "PRIOR_JURORS_MISMATCH",
        "REVEAL_ALREADY_RECORDED", "REVEAL_PHASE_CLOSED", "REVEAL_PHASE_NOT_OPEN",
        "ROUND_CONFLICT", "ROUND_NOT_FOUND", "ROUND_SEQUENCE_INVALID",
        "ROUND_SUPERSEDED", "ROUND_TERMINAL", "RULE_NOT_SETTLEMENT_READY",
        "SELECTION_TOO_LARGE", "STALE_NEW_PRELIMINARY", "STALE_SELECTION_SNAPSHOT",
    ]
    d_cnt = 0
    for code in conflicts:
        expect_eq(f"conflict_{code}", ["dispute-status", code], "409")
        d_cnt += 1
    overrides = [
        ("CORRUPT_STATE", "500"),
        ("CORRUPT_", "500"),
        ("OUTCOME_REPLAY_MISMATCH", "500"),
        ("TRANSACTION_REQUIRED", "500"),
        ("INVALID_AMOUNT", "400"),
        ("INVALID_", "400"),
        ("UNKNOWN_NEW_CODE", "500"),
        ("", "500"),
        ("invalid_lower", "500"),
        ("corrupt_lower", "500"),
    ]
    for code, exp in overrides:
        expect_eq(f"dispute_{code}", ["dispute-status", code], exp)
        d_cnt += 1
    print(f"DISPUTE_HTTP={d_cnt}/{d_cnt} PASS")

    # 2. asset-network.gs parity (including JS Unicode whitespace)
    asset_cases = [
        ("GUSD", "TRC20", 1, 0, 1),
        ("GUSD", "", 0, 0, 1),
        ("USDT", "TRC20", 1, 1, 0),
        ("USDT", "TRC20", 0, 0, 0),
        ("USDT", " \t\r\n", 1, 0, 0),
        ("USDT", "\u00a0\u1680\u2000\u200a\u2028\u2029\u202f\u205f\u3000\ufeff", 1, 0, 0),
        ("USDT", "\u00a0x\ufeff", 1, 1, 0),
        ("USDC", "", 1, 0, 0),
    ]
    a_cnt = 0
    for asset_id, chain, has_leg, exp_pres, exp_gusd in asset_cases:
        expect_eq(f"leg_{a_cnt}", ["asset-legacy-present", asset_id, chain, has_leg], exp_pres)
        expect_eq(f"gusd_{a_cnt}", ["asset-internal-gusd", asset_id, chain, has_leg], exp_gusd)
        a_cnt += 2
    print(f"ASSET_NETWORK={a_cnt}/{a_cnt} PASS")

    # 3. finance-technical-preflight.gs parity
    mask_cases = [
        ([0, 1, 1, 1, 1, 1, 1, 1, 0], 1),     # not present short-circuits to 1
        ([1, 1, 1, 1, 1, 1, 1, 1, 0], 0),     # all ready
        ([1, 0, 1, 1, 1, 1, 1, 1, 0], 2),
        ([1, 1, 0, 1, 1, 1, 1, 1, 0], 4),
        ([1, 1, 1, 0, 1, 1, 1, 1, 0], 8),
        ([1, 1, 1, 1, 0, 1, 1, 1, 0], 16),
        ([1, 1, 1, 1, 1, 0, 1, 1, 0], 32),
        ([1, 1, 1, 1, 1, 1, 0, 1, 0], 64),
        ([1, 1, 1, 1, 1, 1, 1, 0, 0], 128),
        ([1, 1, 1, 1, 1, 1, 1, 1, 1], 256),
        ([1, 0, 0, 0, 0, 0, 0, 0, 1], 510),
    ]
    m_cnt = 0
    for vec, exp in mask_cases:
        expect_eq(f"mask_{m_cnt}", ["rail-mask"] + vec, exp)
        m_cnt += 1
    print(f"RAIL_MASK={m_cnt}/{m_cnt} PASS")

    all_ok_rail = [1, 1, 1, 1, 1, 1, 1, 1, 0]
    bad_rail = [1, 1, 0, 1, 1, 1, 1, 1, 0]
    pf_cases = [
        ([-1], -1),
        ([5], -1),
        ([0], 1),
        ([1] + all_ok_rail, 1),
        ([1] + bad_rail, 0),
        ([2] + all_ok_rail + all_ok_rail, 1),
        ([2] + all_ok_rail + bad_rail, 0),
        ([4] + all_ok_rail * 4, 1),
        ([4] + all_ok_rail * 3 + bad_rail, 0),
    ]
    p_cnt = 0
    for vec, exp in pf_cases:
        expect_eq(f"pf_{p_cnt}", ["preflight-all"] + vec, exp)
        p_cnt += 1
    print(f"PREFLIGHT_ALL={p_cnt}/{p_cnt} PASS")

    # 4. Adversarial / negative fail-closed tests
    expect_fail("no_args", [])
    expect_fail("unknown_cmd", ["nonexistent"])
    expect_fail("bad_int", ["rail-mask", "abc", 1, 1, 1, 1, 1, 1, 1, 0])
    expect_fail("short_preflight", ["preflight-all", 2] + all_ok_rail)
    print("ADVERSARIAL=4/4 PASS")

    total = d_cnt + a_cnt + m_cnt + p_cnt + 4
    print(f"TOTAL={total}/{total} PASS")

if __name__ == "__main__":
    main()
