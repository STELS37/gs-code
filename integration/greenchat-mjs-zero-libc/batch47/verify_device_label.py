#!/usr/bin/env python3
"""Differential parity verifier for batch47 (verify-device-label.mjs)."""
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_device_label.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr
    cases = [
        ("", "Unknown device"),
        ("   ", "Unknown device"),
        ("unknown", "Unknown device"),
        ("UnKnOwN", "Unknown device"),
        ("\u200b\u200eunknown\ufeff", "Unknown device"),
        ("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1", "Safari on iOS"),
        ("Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X) CriOS/115.0.0.0", "Chrome on iOS"),
        ("Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/120.0.0.0 Mobile Safari/537.36", "Chrome on Android"),
        ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/121.0.0.0 Safari/537.36 Edg/121.0.0.0", "Edge on Windows"),
        ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Firefox/122.0", "Firefox on macOS"),
        ("Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:123.0) Gecko/20100101 Firefox/123.0", "Firefox on Linux"),
        ("GreenChat/2.1 (Darwin; arm64)", "Green Chat on macOS"),
        ("Green Chat Desktop (Win32)", "Green Chat on Windows"),
        ("GreenChat Android App", "Green Chat on Android"),
        ("Green Chat iOS", "Green Chat on iOS"),
        ("GreenChat Linux", "Green Chat on Linux"),
        ("Safari only", "Safari"),
        ("FxiOS/120.0", "Firefox on iOS"),
        ("Edg/118.0", "Edge"),
        ("Chrome/120", "Chrome"),
        ("iPad", "iOS"),
        ("mac os 14", "macOS"),
        ("macOS 15", "macOS"),
        ("Win64", "Windows"),
        ("X11", "Linux"),
        ("Custom   \t\n  Device\u00a0\u3000Name", "Custom Device Name"),
        ("\u202eSpoofed\u202c\u2066Label\u2069", "SpoofedLabel"),
        ("A" * 64, "A" * 64),
        ("A" * 65, "A" * 64),
        ("A" * 63 + "\U0001f680" + "tail", "A" * 63),
        ("A" * 62 + "\U0001f680" + "tail", "A" * 62 + "\U0001f680"),
        ("\U0001f680" * 40, "\U0001f680" * 32),
        ("   \u061c\u2060My\u200bCustom\u200fTablet\ufeff   ", "MyCustomTablet"),
        ("curl/8.4.0", "curl/8.4.0"),
        ("Python-urllib/3.12", "Python-urllib/3.12"),
    ]
    checked = 0
    for inp, exp in cases:
        res = run("--label", inp)
        got = res.stdout[:-1] if res.stdout.endswith("\n") else res.stdout
        assert res.returncode == 0 and got == exp, (repr(inp), repr(got), repr(exp))
        checked += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--label").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
