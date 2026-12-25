#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_privacy_policy.elf")

DEFAULTS = {
    "last_seen": "everyone", "profile_photo": "everyone", "group_invite": "everyone",
    "find_by_name": "everyone", "find_by_phone": "contacts", "find_by_email": "contacts",
    "birthday": "contacts", "read_receipts": "on", "typing_indicator": "on",
    "who_can_message": "everyone", "calls": "everyone", "forward_privacy": "off",
    "incognito_mode": "off",
}
TOGGLE = {"read_receipts", "typing_indicator", "forward_privacy", "incognito_mode"}

def ref_effective(key, kind, stored, fallback):
    if kind == "undef":
        return fallback
    if kind == "str":
        if key in TOGGLE and stored in ("on", "off"): return stored
        if key == "who_can_message" and stored in ("everyone", "contacts"): return stored
        if key not in TOGGLE and key != "who_can_message" and stored in ("everyone", "contacts", "nobody"): return stored
    if key == "who_can_message": return "contacts"
    if key in ("read_receipts", "typing_indicator"): return "off"
    if key in ("forward_privacy", "incognito_mode"): return "on"
    return "nobody"

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=8/8" in r.stdout, r.stdout + r.stderr
    keys = list(DEFAULTS.keys()) + ["", "unknown_key", "LAST_SEEN", "who_can_message "]
    parity = 0
    for k in keys:
        r = run("--default", k)
        assert r.returncode == 0
        assert r.stdout.strip() == DEFAULTS.get(k, "UNDEFINED"), (k, r.stdout.strip())
        parity += 1
        fb = DEFAULTS.get(k, "fallback_default")
        for kind, val in [("undef", ""), ("non", "123"), ("str", ""), ("str", "everyone"),
                          ("str", "contacts"), ("str", "nobody"), ("str", "on"), ("str", "off"), ("str", "EVERYONE")]:
            r = run("--effective", k, kind, val, fb)
            assert r.returncode == 0
            exp = ref_effective(k, kind, val, fb)
            assert r.stdout.strip() == exp, (k, kind, val, r.stdout.strip(), exp)
            parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--effective", "last_seen", "badkind", "on", "on").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
