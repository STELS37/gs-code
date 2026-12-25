#!/usr/bin/env python3
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_util_text.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def ref_strip(cp):
    if cp in (0x09, 0x0A, 0x0D): return 0
    if cp < 0x20 or cp == 0x7F: return 1
    if 0x202A <= cp <= 0x202E or 0x2066 <= cp <= 0x2069: return 1
    return 0

def hex_u16(units):
    return "".join(f"{u:04x}" for u in units) if units else "-"

def ref_surr(units):
    i = 0
    while i < len(units):
        c = units[i]
        if 0xD800 <= c <= 0xDBFF:
            if i + 1 < len(units) and 0xDC00 <= units[i + 1] <= 0xDFFF:
                i += 2; continue
            return 1
        if 0xDC00 <= c <= 0xDFFF: return 1
        i += 1
    return 0

def ref_trunc(units, max_cp):
    if max_cp <= 0: return 0
    cp = i = 0
    while i < len(units) and cp < max_cp:
        c = units[i]
        if 0xD800 <= c <= 0xDBFF and i + 1 < len(units) and 0xDC00 <= units[i + 1] <= 0xDFFF:
            i += 2
        else:
            i += 1
        cp += 1
    return i

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=6/6" in r.stdout, r.stdout + r.stderr
    parity = 0
    for cp in [0x00, 0x07, 0x08, 0x09, 0x0A, 0x0B, 0x0C, 0x0D, 0x0E, 0x1F, 0x20, 0x7F,
               0x200E, 0x200F, 0x2029, 0x202A, 0x202B, 0x202C, 0x202D, 0x202E, 0x202F,
               0x2065, 0x2066, 0x2067, 0x2068, 0x2069, 0x206A, 0x1F680]:
        r = run("--strip", str(cp))
        assert r.returncode == 0 and r.stdout.strip() == str(ref_strip(cp)), (hex(cp), r.stdout.strip())
        parity += 1
    u_samples = [
        [], [0x0041], [0xD83D], [0xDE80], [0xD83D, 0x0041],
        [0xDE80, 0xD83D], [0xD83D, 0xDE80, 0xD83D],
        [0xD83D, 0xD83D, 0xDE80], [0xD83D, 0xDE80, 0xD83D, 0xDE80],
    ]
    for u in u_samples:
        r = run("--surrogate", hex_u16(u))
        assert r.returncode == 0 and r.stdout.strip() == str(ref_surr(u)), (u, r.stdout.strip())
        parity += 1
    for u, mc in [([], 0), ([], 5), ([0x61, 0x62, 0x63], 0), ([0x61, 0x62, 0x63], 2),
                  ([0xD83D, 0xDE80, 0x2728, 0x0061], 1), ([0xD83D, 0xDE80, 0x2728, 0x0061], 2),
                  ([0xD83D, 0xD83D, 0xDE80, 0x007A], 2), ([0xD83D, 0x0061], 1)]:
        r = run("--trunc", hex_u16(u), str(mc))
        assert r.returncode == 0 and r.stdout.strip() == str(ref_trunc(u, mc)), (u, mc, r.stdout.strip())
        parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--surrogate", "xyz").returncode == 2; neg += 1
    assert run("--strip", "-1").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
