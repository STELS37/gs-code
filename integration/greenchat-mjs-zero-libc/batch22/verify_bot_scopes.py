#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_bot_scopes.elf")

SCOPES = [
    "updates", "messages", "message_manage", "chat_read", "chat_manage",
    "media", "files", "commands", "webhooks", "payments",
    "miniapps", "polls", "reactions",
]

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def ref_mask(items):
    m = 0
    for s in items:
        if s not in SCOPES:
            return (0, 0)
        m |= 1 << SCOPES.index(s)
    return (1, m)

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=5/5" in r.stdout, r.stdout + r.stderr
    parity = 0
    for s in SCOPES + ["unknown", "MESSAGES", ""]:
        exp = str(SCOPES.index(s)) if s in SCOPES else "-1"
        r = run("--bit", s)
        assert r.returncode == 0 and r.stdout.strip() == exp, (s, exp, r.stdout.strip())
        parity += 1
    mask_cases = [
        [],
        ["updates"],
        ["reactions"],
        ["updates", "reactions"],
        ["messages", "media", "webhooks", "polls"],
        ["messages", "messages", "chat_read"],
        SCOPES,
        ["updates", "invalid"],
        ["admin"],
    ]
    for items in mask_cases:
        ok, m = ref_mask(items)
        exp = f"{ok} {m}"
        r = run("--mask", *items)
        assert r.returncode == 0 and r.stdout.strip() == exp, (items, exp, r.stdout.strip())
        parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--bit").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
