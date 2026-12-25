#!/usr/bin/env python3
"""Differential parity verifier for batch37 (verify-dispute-http-errors.mjs)."""
import os, re, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_dispute_http_errors.elf")
TS_PATH = "/srv/projects/green_chat/server/src/core/dispute_http_errors.ts"

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr
    with open(TS_PATH, encoding="utf-8") as f:
        ts = f.read()
    reviewed = [(m.group(1), int(m.group(2))) for m in re.finditer(r'case "([A-Z0-9_]+)": throw new ApiError\("[^"]+", (\d+),', ts)]
    assert len(reviewed) == 45, len(reviewed)
    rmap = dict(reviewed)

    def oracle(code):
        if code.startswith("CORRUPT_") or code in ("OUTCOME_REPLAY_MISMATCH", "TRANSACTION_REQUIRED"):
            return 500
        if code.startswith("INVALID_"):
            return 400
        return rmap.get(code, 500)

    probes = [
        "", "CORRUPT_", "CORRUPT_STATE", "CORRUPT_HASH",
        "OUTCOME_REPLAY_MISMATCH", "TRANSACTION_REQUIRED",
        "INVALID_", "INVALID_PAYLOAD", "INVALID_CASE_ID", "INVALID_CORRUPT_X",
        "UNKNOWN_CODE", "case_not_found", "CORRUPT", "INVALID",
        "APPEAL_ALREADY_RECORDED_EXTRA", "STALE_SELECTION_SNAPSHOT_",
        *[k for k, _ in reviewed],
        *[k.lower() for k, _ in reviewed],
    ]
    checked = 0
    for code in probes:
        res = run("--status", code)
        assert res.returncode == 0 and int(res.stdout.strip()) == oracle(code), (code, res.stdout)
        checked += 1

    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--status").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
