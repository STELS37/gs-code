#!/usr/bin/env python3
import os, subprocess, sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_privacy_policy.elf")

def run(*args):
    p = subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip(), p.stderr.strip()

def py_toggle_key(k):
    return k in ("read_receipts", "typing_indicator", "forward_privacy", "incognito_mode")

def py_allowed(k, v):
    if py_toggle_key(k):
        return v in ("on", "off")
    if k == "who_can_message":
        return v in ("everyone", "contacts")
    return v in ("everyone", "contacts", "nobody")

def py_default(k):
    if k in ("last_seen", "profile_photo", "group_invite", "find_by_name", "who_can_message", "calls"):
        return 1
    if k in ("find_by_phone", "find_by_email", "birthday"):
        return 2
    if k in ("read_receipts", "typing_indicator"):
        return 4
    if k in ("forward_privacy", "incognito_mode"):
        return 5
    return 0

def py_effective(k, s, st):
    if st == 0: return 0
    if st == 1 and py_allowed(k, s): return 1
    if k == "who_can_message": return 2
    if k in ("read_receipts", "typing_indicator"): return 3
    if k in ("forward_privacy", "incognito_mode"): return 4
    return 5

ok = 0
keys = [
    "last_seen", "profile_photo", "group_invite", "find_by_name",
    "who_can_message", "calls", "find_by_phone", "find_by_email",
    "birthday", "read_receipts", "typing_indicator", "forward_privacy",
    "incognito_mode", "unknown_key"
]
for k in keys:
    rc, out, _ = run("default", k)
    assert rc == 0 and out == str(py_default(k)), (k, rc, out)
    ok += 1

allowed_cases = [
    ("read_receipts", "on"), ("read_receipts", "off"), ("read_receipts", "everyone"),
    ("who_can_message", "everyone"), ("who_can_message", "contacts"), ("who_can_message", "nobody"),
    ("last_seen", "nobody"), ("last_seen", "on"), ("calls", "contacts"),
]
for k, v in allowed_cases:
    rc, out, _ = run("allowed", k, v)
    assert rc == 0 and out == ("1" if py_allowed(k, v) else "0"), (k, v, rc, out)
    ok += 1

eff_cases = [
    ("last_seen", "", 0),
    ("last_seen", "contacts", 1),
    ("last_seen", "on", 1),
    ("last_seen", "contacts", 2),
    ("who_can_message", "nobody", 1),
    ("who_can_message", "contacts", 1),
    ("read_receipts", "bogus", 1),
    ("typing_indicator", "on", 2),
    ("forward_privacy", "off", 1),
    ("incognito_mode", "bad", 1),
]
for k, s, st in eff_cases:
    rc, out, _ = run("effective", k, s, str(st))
    assert rc == 0 and out == str(py_effective(k, s, st)), (k, s, st, rc, out)
    ok += 1

neg = 0
for args in [(), ("badcmd",), ("effective", "last_seen", "on", "3"), ("effective", "last_seen", "on", "abc")]:
    rc, _, _ = run(*args)
    assert rc == 2, (args, rc)
    neg += 1

print(f"PARITY_OK={ok} NEG_OK={neg}")
