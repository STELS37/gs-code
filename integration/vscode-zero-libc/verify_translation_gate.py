#!/usr/bin/env python3
import hashlib
import json
import os
import subprocess
import sys

BIN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_vscode_translation_gate.elf")


def run_env_empty(*args):
    return subprocess.run([BIN, *args], env={"PATH": ""}, capture_output=True, text=True)


def main():
    passed = 0
    total = 0

    def check(name, cond, detail=""):
        nonlocal passed, total
        total += 1
        if not cond:
            print(f"FAIL: {name} {detail}", file=sys.stderr)
            sys.exit(1)
        passed += 1

    # 1. selftest
    p = run_env_empty("--selftest")
    check("selftest", p.returncode == 0 and json.loads(p.stdout) == {"ok": True, "selftest": 10}, p.stdout)

    # 2. Cyrillic UTF-8 checks
    p = run_env_empty("--check-cyrillic", "чистая_прибыль")
    check("cyr:ru", p.returncode == 0 and json.loads(p.stdout)["cyrillic"] == 13, p.stdout)
    p = run_env_empty("--check-cyrillic", "net_profit")
    check("cyr:ascii", p.returncode == 0 and json.loads(p.stdout)["cyrillic"] == 0, p.stdout)

    # 3. Invalid UTF-8 fail-closed
    p = subprocess.run([BIN, b"--check-cyrillic", b"\xd0"], env={"PATH": ""}, capture_output=True)
    check("cyr:bad_utf8", p.returncode == 1 and json.loads(p.stdout.decode())["reason"] == "invalid_utf8", repr(p.stdout))

    # 4. Budget checks (test-live-model.cjs:57-64)
    for acc, rem, calls, exp, rc, reason in [
        ("3", "0", "1", "3", 0, "ok"),
        ("3", "0", "2", "3", 0, "ok"),
        ("2", "0", "1", "3", 1, "accepted_mismatch"),
        ("3", "1", "1", "3", 1, "remaining_nonzero"),
        ("3", "0", "0", "3", 1, "model_calls_out_of_budget"),
        ("3", "0", "3", "3", 1, "model_calls_out_of_budget"),
    ]:
        p = run_env_empty("--check-budget", acc, rem, calls, exp)
        check(f"budget:{acc}:{rem}:{calls}", p.returncode == rc and json.loads(p.stdout)["reason"] == reason, p.stdout)

    # 5. Cross-file reuse checks (test-live-model.cjs:77-78)
    for bef, aft, rem, rc, reason in [
        ("1", "1", "0", 0, "ok"),
        ("1", "2", "0", 1, "unexpected_model_call"),
        ("1", "1", "1", 1, "remaining_nonzero"),
    ]:
        p = run_env_empty("--check-reuse", bef, aft, rem)
        check(f"reuse:{bef}:{aft}:{rem}", p.returncode == rc and json.loads(p.stdout)["reason"] == reason, p.stdout)

    # 6. Symbol ID checks
    for sym, rc, reason in [
        ("function:net_profit", 0, "ok"),
        ("net_profit:parameter:0", 0, "ok"),
        ("net_profit:parameter:12", 0, "ok"),
        ("function:123bad", 1, "invalid_fn_name"),
        ("net_profit:parameter:x", 1, "invalid_param_index"),
        ("other:foo", 1, "unsupported_symbol_kind"),
    ]:
        p = run_env_empty("--check-symbol-id", sym)
        check(f"sym:{sym}", p.returncode == rc and json.loads(p.stdout)["reason"] == reason, p.stdout)

    # 7. Receipt strict JSON + SHA-256
    sample = '{"accepted":3,"remaining":0,"modelCalls":1}'
    exp_sha = hashlib.sha256(sample.encode("utf-8")).hexdigest()
    p = run_env_empty("--check-receipt", sample)
    obj = json.loads(p.stdout)
    check("receipt:ok", p.returncode == 0 and obj["sha256"] == exp_sha, p.stdout)
    p = run_env_empty("--check-receipt", '{"a":1,"a":2}')
    check("receipt:dup", p.returncode == 1 and json.loads(p.stdout)["reason"] == "json_invalid", p.stdout)

    print(f"VSCODE_TRANSLATION_GATE_PASS={passed}/{total}")


if __name__ == "__main__":
    main()
