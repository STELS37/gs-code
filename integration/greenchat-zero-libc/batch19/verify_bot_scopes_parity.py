#!/usr/bin/env python3
import json
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_bot_scopes.elf")

SCOPES = [
    ("updates", 1),
    ("messages", 2),
    ("media", 4),
    ("polls", 8),
    ("reactions", 16),
    ("message_manage", 32),
    ("chat_read", 64),
    ("chat_manage", 128),
    ("files", 256),
    ("webhooks", 512),
    ("commands", 1024),
    ("payments", 2048),
    ("miniapps", 4096),
]
SCOPE_MAP = dict(SCOPES)
FULL_MASK = 8191

CLS_LEGACY_FULL = 1
CLS_EXPLICIT_SCOPES = 2
CLS_CORRUPT_ROOT = 3
CLS_CORRUPT_PLATFORM = 4
CLS_CORRUPT_SCOPES = 5


def run_elf(*args):
    env = {"PATH": ""}
    proc = subprocess.run([ELF, *args], capture_output=True, text=True, env=env, timeout=10)
    return proc.returncode, proc.stdout.strip(), proc.stderr.strip()


def ref_eval(raw: str):
    def pairs_last_wins(pairs):
        d = {}
        for k, v in pairs:
            d[k] = v
        return d

    try:
        root = json.loads(raw, object_pairs_hook=pairs_last_wins)
    except Exception:
        return 0, CLS_CORRUPT_ROOT
    if not isinstance(root, dict):
        return 0, CLS_CORRUPT_ROOT
    if "bot_platform" not in root:
        return FULL_MASK, CLS_LEGACY_FULL
    bp = root["bot_platform"]
    if not isinstance(bp, dict):
        return 0, CLS_CORRUPT_PLATFORM
    if "scopes" not in bp:
        return FULL_MASK, CLS_LEGACY_FULL
    scopes = bp["scopes"]
    if not isinstance(scopes, list):
        return 0, CLS_CORRUPT_SCOPES
    mask = 0
    for item in scopes:
        if not isinstance(item, str) or item not in SCOPE_MAP:
            return 0, CLS_CORRUPT_SCOPES
        mask |= SCOPE_MAP[item]
    return mask, CLS_EXPLICIT_SCOPES


def main():
    passed = 0
    total = 0

    def check(cond, desc):
        nonlocal passed, total
        total += 1
        if cond:
            passed += 1
        else:
            print(f"FAIL: {desc}", file=sys.stderr)

    # 1. Selftest
    rc, out, err = run_elf("--selftest")
    check(rc == 0 and out == '{"selftest_pass":8,"selftest_total":8}', f"selftest rc={rc} out={out} err={err}")

    # 2. All 13 scope bits + unknown scope negative test
    for name, bit in SCOPES:
        rc, out, err = run_elf("--scope-bit", name)
        check(rc == 0 and out == f'{{"status":1,"bit":{bit}}}', f"scope-bit {name} rc={rc} out={out}")

    for bad_name in ["", "admin", "UPDATES", "updates ", "payments_all", "unknown_scope"]:
        rc, out, err = run_elf("--scope-bit", bad_name)
        check(rc == 1 and out == '{"status":0,"bit":0}', f"bad scope-bit {bad_name!r} rc={rc} out={out}")

    # 3. has-scope tests (positive + negative + fail-closed)
    check_cases = [
        (0, "updates", 0, 0),
        (1, "updates", 0, 1),
        (8191, "miniapps", 0, 1),
        (4096, "miniapps", 0, 1),
        (4095, "miniapps", 0, 0),
        (2048 | 32, "message_manage", 0, 1),
        (2048 | 32, "chat_manage", 0, 0),
        (8192, "updates", 1, None),
        (-1, "updates", 1, None),
        ("abc", "updates", 1, None),
        (1, "badscope", 1, None),
    ]
    for mask, name, exp_rc, exp_has in check_cases:
        rc, out, err = run_elf("--has-scope", str(mask), name)
        if exp_rc == 0:
            check(rc == 0 and out == f'{{"status":1,"has":{exp_has}}}', f"has-scope {mask} {name} rc={rc} out={out}")
        else:
            check(rc == 1 and out == '{"status":0,"has":0}', f"neg has-scope {mask} {name} rc={rc} out={out}")

    # 4. Eval differential parity cases
    eval_cases = [
        "{}",
        "  { \t\n }  ",
        '{"other": 123, "arr": [1, true, false, null, -3.5e+2]}',
        '{"bot_platform": {}}',
        '{"bot_platform": {"webhook_url": "https://example.com/hook"}}',
        '{"bot_platform": {"scopes": []}}',
        '{"bot_platform": {"scopes": ["updates"]}}',
        '{"bot_platform": {"scopes": ["updates","messages","media","polls","reactions","message_manage","chat_read","chat_manage","files","webhooks","commands","payments","miniapps"]}}',
        '{"bot_platform": {"scopes": ["updates","updates","miniapps","miniapps"]}}',
        '{"bot_platform": {"scopes": ["\\u0075pdates","\\u006diniapps"]}}',
        '{"bot_platform": {"scopes": ["updates","unknown"]}}',
        '{"bot_platform": {"scopes": [123]}}',
        '{"bot_platform": {"scopes": [null]}}',
        '{"bot_platform": {"scopes": [true]}}',
        '{"bot_platform": {"scopes": "updates"}}',
        '{"bot_platform": {"scopes": null}}',
        '{"bot_platform": {"scopes": {}}}',
        '{"bot_platform": null}',
        '{"bot_platform": []}',
        '{"bot_platform": "legacy"}',
        '{"bot_platform": 42}',
        '{"bot_platform": true}',
        "[]",
        '"hello"',
        "123",
        "true",
        "null",
        "",
        "{",
        '{"bot_platform": {"scopes": ["updates",]}}',
        '{} trailing',
        '{"bot_platform": {"scopes": ["updates"]} "x":1}',
        '{"bot_platform": "bad", "bot_platform": {"scopes": ["files"]}}',
        '{"bot_platform": {"scopes": ["files"]}, "bot_platform": "bad"}',
        '{"bot_platform": {"scopes": "bad", "scopes": ["webhooks","commands"]}}',
        '{"bot_platform": {"scopes": ["webhooks"], "scopes": ["bad"]}}',
        '{"bot_platform": {"scopes": ["bad"]}, "bot_platform": {}}',
        '{"a":"\\uD83D\\uDE00","bot_platform":{"scopes":["payments"]}}',
    ]

    for raw in eval_cases:
        exp_mask, exp_cls = ref_eval(raw)
        rc, out, err = run_elf("--eval", raw)
        exp_out = f'{{"status":1,"mask":{exp_mask},"cls":{exp_cls}}}'
        check(rc == 0 and out == exp_out, f"eval {raw!r} got rc={rc} out={out} exp={exp_out}")

    print(f"PARITY {passed}/{total} PASS")
    return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(main())
