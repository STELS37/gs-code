#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_reaction_policy.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def ref_trim(c):
    return 1 if (0x09 <= c <= 0x0D or c in (0x20, 0xA0, 0x1680, 0x2028, 0x2029, 0x202F, 0x205F, 0x3000, 0xFEFF) or 0x2000 <= c <= 0x200A) else 0

def ref_bidi(c):
    return 1 if (c in (0x061C, 0x200E, 0x200F) or 0x202A <= c <= 0x202E or 0x2066 <= c <= 0x2069) else 0

def ref_ctrl(c):
    return 1 if (c <= 0x1F or c == 0x7F or ref_bidi(c)) else 0

def ref_page_int(raw, fb, allow_zero):
    if raw == "":
        return str(fb)
    if not raw.isdigit() or not all('0' <= ch <= '9' for ch in raw):
        return "ERR"
    v = int(raw)
    if v > 9007199254740991:
        return "ERR"
    if not allow_zero and v == 0:
        return "ERR"
    return str(v)

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr
    parity = 0
    for c in [0x00, 0x08, 0x09, 0x0D, 0x0E, 0x1F, 0x20, 0x41, 0x7F, 0xA0, 0x61C, 0x1680,
              0x2000, 0x200A, 0x200B, 0x200E, 0x200F, 0x2028, 0x202A, 0x202E, 0x202F,
              0x205F, 0x2066, 0x2069, 0x206A, 0x3000, 0xFEFF]:
        assert run("--trim", str(c)).stdout.strip() == str(ref_trim(c)); parity += 1
        assert run("--bidi", str(c)).stdout.strip() == str(ref_bidi(c)); parity += 1
        assert run("--ctrl", str(c)).stdout.strip() == str(ref_ctrl(c)); parity += 1
    for raw, fb, az in [
        ("", 50, 0), ("", 0, 1), ("0", 50, 0), ("0", 0, 1), ("1", 50, 0),
        ("42", 50, 0), ("9007199254740991", 50, 0), ("9007199254740992", 50, 0),
        ("-1", 50, 0), ("1.0", 50, 0), (" 1", 50, 0), ("abc", 50, 0),
    ]:
        exp = ref_page_int(raw, fb, az)
        r = run("--page-int", raw, str(fb), str(az))
        assert r.returncode == 0 and r.stdout.strip() == exp, (raw, fb, az, exp, r.stdout.strip())
        parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--trim", "65536").returncode == 2; neg += 1
    assert run("--page-int", "1", "50", "2").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
