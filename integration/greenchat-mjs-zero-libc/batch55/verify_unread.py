#!/usr/bin/env python3
"""Differential parity verifier for batch55 (verify-unread.mjs)."""
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_unread.elf")

def run(data, *args):
    return subprocess.run([ELF, *args], input=data, env={"PATH": ""}, capture_output=True, text=True)

def oracle(lines):
    seen = set()
    unread = mentions = badge = 0
    for ln in lines:
        if not ln: continue
        mid, has_alb, alb, is_u, is_m, is_muted = ln.split("|")
        if is_u != "1": continue
        key = ("a:" + alb) if has_alb == "1" else ("m:" + mid)
        if key in seen: continue
        seen.add(key)
        unread += 1
        if is_m == "1": mentions += 1
        if is_muted != "1" or is_m == "1": badge += 1
    return f"unread_units:{unread}:mentions:{mentions}:badge_eligible:{badge}"

def main():
    r = run("", "--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=3/3" in r.stdout, r.stdout + r.stderr
    cases = [
        [],
        ["1|0||1|0|0"],
        ["1|0||0|1|0", "2|0||1|1|0"],
        # Album dedup: 3 messages in same album count as 1 unit
        ["10|1|albA|1|0|0", "11|1|albA|1|0|0", "12|1|albA|1|0|0"],
        # Collision preservation: message id=42 (no album) vs album_id='m42'
        ["42|0||1|0|0", "43|1|m42|1|0|0"],
        # Muted chat: unread counts, badge excluded unless mention
        ["1|0||1|0|1", "2|0||1|1|1", "3|0||1|0|0"],
        # Mixed albums, singles, read/unread, muted
        ["1|1|a1|1|0|0", "2|1|a1|1|1|0", "3|0||1|0|1", "4|0||1|1|1", "5|0||0|0|0", "6|0||1|0|0"],
    ]
    checked = 0
    for lines in cases:
        inp = "\n".join(lines) + ("\n" if lines else "")
        res = run(inp, "--count-stdin")
        exp = oracle(lines)
        assert res.returncode == 0 and res.stdout.strip() == exp, (lines, res.stdout, exp)
        checked += 1
    neg = 0
    assert run("").returncode == 2; neg += 1
    assert run("", "--bogus").returncode == 2; neg += 1
    assert run("", "--count-stdin", "extra").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
