#!/usr/bin/env python3
import json
import os
import subprocess
import sys

BIN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_vscode_host_contract.elf")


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

    # 2. extension ID (case-insensitive)
    for ext_id, rc, reason in [
        ("globalsystem.gs-code-language-view", 0, "ok"),
        ("GlobalSystem.GS-Code-Language-View", 0, "ok"),
        ("other.extension", 1, "ext_id_mismatch"),
    ]:
        p = run_env_empty("--check-ext-id", ext_id)
        check(f"ext:{ext_id}", p.returncode == rc and json.loads(p.stdout)["reason"] == reason, p.stdout)

    # 3. locales (test-host.cjs:23,36,51)
    for loc, rc, reason in [
        ("ru", 0, "ok"),
        ("zh-TW", 0, "ok"),
        ("ar", 0, "ok"),
        ("en", 0, "ok"),
        ("auto", 0, "ok"),
        ("xx", 1, "unsupported_locale"),
        ("-bad", 1, "invalid_hyphen"),
        ("ru/..", 1, "invalid_char"),
    ]:
        p = run_env_empty("--check-locale", loc)
        check(f"loc:{loc}", p.returncode == rc and json.loads(p.stdout)["reason"] == reason, p.stdout)

    # 4. state-model label keys (test-host.cjs:83)
    for lbl, rc, reason in [
        ("lexeme:state", 0, "ok"),
        ("state:field:value", 0, "ok"),
        ("state:operation:credit:parameter:value", 0, "ok"),
        ("lexeme:123", 1, "invalid_lexeme"),
        ("state:field:", 1, "invalid_field"),
        ("state:operation:credit:field:x", 1, "missing_parameter_segment"),
        ("state:operation:1bad:parameter:v", 1, "invalid_operation_name"),
        ("state:operation:credit:parameter:1v", 1, "invalid_parameter_name"),
        ("other:foo", 1, "unsupported_label_kind"),
    ]:
        p = run_env_empty("--check-state-label", lbl)
        check(f"lbl:{lbl}", p.returncode == rc and json.loads(p.stdout)["reason"] == reason, p.stdout)

    # 5. concurrent canonical file conflict (test-host.cjs:71-72)
    h1, h2 = "a" * 64, "b" * 64
    for a, b, rc, reason in [
        (h1, h1, 0, "ok"),
        (h1, h2, 1, "canonical_file_changed"),
        ("bad", h1, 1, "invalid_base_sha"),
        (h1, "bad", 1, "invalid_disk_sha"),
    ]:
        p = run_env_empty("--check-conflict", a, b)
        check(f"conflict:{a[:3]}:{b[:3]}", p.returncode == rc and json.loads(p.stdout)["reason"] == reason, p.stdout)

    # 6. canonical dir hygiene (test-host.cjs:93)
    for act, exp, rc, reason in [
        ("2", "2", 0, "ok"),
        ("3", "2", 1, "unexpected_dir_entries"),
        ("x", "2", 1, "invalid_number"),
    ]:
        p = run_env_empty("--check-canonical-dir", act, exp)
        check(f"dir:{act}:{exp}", p.returncode == rc and json.loads(p.stdout)["reason"] == reason, p.stdout)

    print(f"VSCODE_HOST_CONTRACT_PASS={passed}/{total}")


if __name__ == "__main__":
    main()
