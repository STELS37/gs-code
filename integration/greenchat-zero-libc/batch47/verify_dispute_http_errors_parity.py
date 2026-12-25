#!/usr/bin/env python3
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(DIR, "gs_greenchat_dispute_http_errors.elf")

CONFLICTS = {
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
}


def run(*args):
    p = subprocess.run([BIN, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip(), p.stderr.strip()


def py_status(code):
    if code.startswith("CORRUPT_") or code in ("OUTCOME_REPLAY_MISMATCH", "TRANSACTION_REQUIRED"):
        return 500
    if code.startswith("INVALID_"):
        return 400
    if code in CONFLICTS:
        return 409
    return 500


def main():
    rc, out, _ = run("--selftest")
    assert rc == 0 and out == "SELFTEST_OK=4/4", f"selftest failed: {rc} {out}"

    parity = 0
    for code in [
        "CORRUPT_STATE",
        "OUTCOME_REPLAY_MISMATCH",
        "TRANSACTION_REQUIRED",
        "INVALID_PAYLOAD",
        "INVALID_SIGNATURE",
        "UNKNOWN_CODE",
        "INTERNAL_ERROR",
        *sorted(CONFLICTS),
    ]:
        exp = py_status(code)
        rc, out, _ = run("status", code)
        assert rc == 0 and out == str(exp), f"mismatch {code}: {rc} {out} vs {exp}"
        parity += 1

    neg = 0
    for bad in [(), ("status",), ("other", "CASE_NOT_FOUND")]:
        rc, _, _ = run(*bad)
        assert rc == 2
        neg += 1

    print(f"PARITY_OK={parity} NEG_OK={neg}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
