#!/usr/bin/env python3
import hashlib
import json
import os
import subprocess
import sys

BIN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_vscode_view_guard.elf")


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
    check("selftest", p.returncode == 0 and json.loads(p.stdout) == {"ok": True, "selftest": 12}, p.stdout)

    # 2. URI validation parity + negative fail-closed
    uri_cases = [
        ("file", "/srv/app/main.gs", "", 0, "ok"),
        ("file", "/srv/app/MAIN.GS", "", 0, "ok"),
        ("file", "/srv/app/main.gs", "extra", 1, "file_scheme_unexpected_query"),
        ("gs-view", "/srv/app/main.gs", "550e8400-e29b-41d4-a716-446655440000", 0, "ok"),
        ("gs-view", "/srv/app/main.gs", "", 1, "invalid_view_id"),
        ("gs-view", "/srv/app/main.gs", "../bad", 1, "invalid_view_id"),
        ("http", "/srv/app/main.gs", "id1", 1, "unsupported_scheme"),
        ("file", "/srv/app/../secret.gs", "", 1, "path_unsafe"),
        ("file", "/srv/app/main.mjs", "", 1, "not_gs_extension"),
        ("file", "", "", 1, "path_empty_or_too_long"),
    ]
    for scheme, path, query, exp_rc, exp_reason in uri_cases:
        p = run_env_empty("--check-uri", scheme, path, query)
        obj = json.loads(p.stdout)
        check(f"uri:{scheme}:{path}:{query}", p.returncode == exp_rc and obj["reason"] == exp_reason, p.stdout)

    # 3. save-guard parity + negative fail-closed
    h1 = "a" * 64
    h2 = "b" * 64
    sg_cases = [
        ("0", "", h1, 0, "ok"),
        ("false", h1, h1, 0, "ok"),
        ("1", "", h1, 1, "canonical_editor_dirty"),
        ("true", h1, h1, 1, "canonical_editor_dirty"),
        ("0", h2, h1, 1, "stale_restored_hash"),
        ("0", "bad", h1, 1, "invalid_restored_hash"),
        ("0", "", "bad", 1, "invalid_base_hash"),
        ("maybe", "", h1, 1, "invalid_dirty_flag"),
    ]
    for dirty, rh, bh, exp_rc, exp_reason in sg_cases:
        p = run_env_empty("--save-guard", dirty, rh, bh)
        obj = json.loads(p.stdout)
        check(f"sg:{dirty}:{rh[:4]}:{bh[:4]}", p.returncode == exp_rc and obj["reason"] == exp_reason, p.stdout)

    # 4. bounded recovery window (slice(0, -8) keeping live)
    for tot, live, exp_evict, exp_retain in [
        ("5", "1", 0, 5),
        ("8", "2", 0, 8),
        ("12", "1", 4, 8),
        ("12", "10", 2, 10),
    ]:
        p = run_env_empty("--evict-count", tot, live)
        obj = json.loads(p.stdout)
        check(f"evict:{tot}:{live}", p.returncode == 0 and obj["evict"] == exp_evict and obj["retain"] == exp_retain, p.stdout)

    p = run_env_empty("--evict-count", "3", "5")
    check("evict:invalid", p.returncode == 1 and json.loads(p.stdout)["reason"] == "invalid_counts", p.stdout)

    # 5. strict JSON + SHA-256 parity
    sample = '{"locale":"ru","aliases":{"foo":"bar"}}'
    exp_sha = hashlib.sha256(sample.encode("utf-8")).hexdigest()
    p = run_env_empty("--check-json", sample)
    obj = json.loads(p.stdout)
    check("json:good", p.returncode == 0 and obj["ok"] is True and obj["sha256"] == exp_sha, p.stdout)

    p = run_env_empty("--check-json", '{"a":1,"a":2}')
    check("json:dup", p.returncode == 1 and json.loads(p.stdout)["reason"] == "json_invalid", p.stdout)

    p = run_env_empty("--check-json", '{bad')
    check("json:bad", p.returncode == 1 and json.loads(p.stdout)["reason"] == "json_invalid", p.stdout)

    print(f"VSCODE_GUARD_PARITY_PASS={passed}/{total}")


if __name__ == "__main__":
    main()
