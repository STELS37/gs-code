#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for gs_greenchat_geo_region.elf."""
import ipaddress
import json
import os
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_greenchat_geo_region.elf")


def run_elf(args):
    return subprocess.run([ELF] + args, text=True, capture_output=True, env={}, timeout=10)


def ip_words(ip_obj):
    if ip_obj.version == 4:
        return [int(ip_obj), 0, 0, 0]
    n = int(ip_obj)
    return [(n >> (96 - 32 * k)) & 0xFFFFFFFF for k in range(4)]


def ref_parse_ip(s):
    t = s.strip().split("%", 1)[0]
    if not t:
        return None
    if t.lower().startswith("::ffff:"):
        cand = t[7:]
        try:
            v4 = ipaddress.IPv4Address(cand)
            return {"status": 0, "version": 4, "bits": 32, **dict(zip(("w0", "w1", "w2", "w3"), ip_words(v4)))}
        except ValueError:
            pass
    try:
        v4 = ipaddress.IPv4Address(t)
        return {"status": 0, "version": 4, "bits": 32, **dict(zip(("w0", "w1", "w2", "w3"), ip_words(v4)))}
    except ValueError:
        pass
    try:
        v6 = ipaddress.IPv6Address(t)
        return {"status": 0, "version": 6, "bits": 128, **dict(zip(("w0", "w1", "w2", "w3"), ip_words(v6)))}
    except ValueError:
        return None


def main():
    passed = 0
    total = 0

    def check(cond, msg):
        nonlocal passed, total
        total += 1
        if not cond:
            print(f"FAIL: {msg}", file=sys.stderr)
            sys.exit(1)
        passed += 1

    # 1. --selftest
    r = run_elf(["--selftest"])
    check(r.returncode == 0 and json.loads(r.stdout) == {"ok": True, "selftest": 8}, f"selftest: {r.stdout}")

    # 2. Valid IPv4 + IPv6 + ::ffff: + %zone + whitespace parity
    ip_cases = [
        "0.0.0.0",
        "127.0.0.1",
        "192.168.1.5",
        "255.255.255.255",
        "  10.20.30.40  ",
        "::ffff:192.0.2.128",
        "::FFFF:10.0.0.1",
        "  ::ffff:8.8.8.8%lo0\t",
        "::",
        "::1",
        "fe80::1%eth0",
        "2001:db8::1",
        "2001:0db8:0000:0000:0000:ff00:0042:8329",
        "2001:db8:abcd::",
        "abcd:ef01:2345:6789:abcd:ef01:2345:6789",
        "ff02::1",
    ]
    for s in ip_cases:
        exp = ref_parse_ip(s)
        r = run_elf(["--parse-ip", s])
        got = json.loads(r.stdout)
        check(r.returncode == 0 and got == exp, f"parse-ip {s!r}: got={got} exp={exp}")

    # 3. CIDR parity
    cidr_cases = [
        ("192.168.1.200/24", 4, 24, "192.168.1.0"),
        ("10.25.30.40/8", 4, 8, "10.0.0.0"),
        ("1.2.3.4/32", 4, 32, "1.2.3.4"),
        ("1.2.3.4/0", 4, 0, "0.0.0.0"),
        ("1.2.3.4/", 4, 0, "0.0.0.0"),
        ("1.2.3.4/  ", 4, 0, "0.0.0.0"),
        ("::ffff:192.168.5.99/24", 4, 24, "192.168.5.0"),
        ("2001:db8:abcd::1/32", 6, 32, "2001:db8::"),
        ("2001:db8:abcd::1/48", 6, 48, "2001:db8:abcd::"),
        ("2001:db8:abcd::1/128", 6, 128, "2001:db8:abcd::1"),
        ("fe80::1/10", 6, 10, "fe80::"),
        ("fe80::1/0", 6, 0, "::"),
        ("2001:db8::1", 6, 128, "2001:db8::1"),
    ]
    for s, ver, bits, base_ip in cidr_cases:
        w = ip_words(ipaddress.ip_address(base_ip))
        exp = {"status": 0, "version": ver, "bits": bits, "w0": w[0], "w1": w[1], "w2": w[2], "w3": w[3]}
        r = run_elf(["--parse-cidr", s])
        got = json.loads(r.stdout)
        check(r.returncode == 0 and got == exp, f"parse-cidr {s!r}: got={got} exp={exp}")

    # 4. First-match operator-order region lookup
    table = ["10.0.0.0/8=101", "10.2.0.0/16=102", "192.168.0.0/16=201", "2001:db8::/32=301", "fe80::/10=302"]
    lookup_cases = [
        ("10.2.3.4", 101, True),       # operator-order first match wins
        ("::ffff:192.168.1.9", 201, True),
        ("2001:db8:99::1", 301, True),
        ("fe80::1%wlan0", 302, True),
        ("8.8.8.8", 0, False),
        ("2606:4700:4700::1111", 0, False),
    ]
    for ip_s, reg, matched in lookup_cases:
        r = run_elf(["--lookup", ip_s] + table)
        got = json.loads(r.stdout)
        exp = {"status": 0, "region": reg, "matched": matched}
        check(r.returncode == 0 and got == exp, f"lookup {ip_s}: got={got} exp={exp}")

    # 5. Negative fail-closed tests
    bad_ips = ["", "   ", "01.2.3.4", "256.0.0.1", "1.2.3", "1.2.3.4.5", "1::2::3", "1:2:3:4:5:6:7", "1:2:3:4:5:6:7:8:9", "gggg::1", "1::2:"]
    for s in bad_ips:
        r = run_elf(["--parse-ip", s])
        check(r.returncode == 1 and json.loads(r.stdout)["status"] == 1, f"bad ip {s!r}: rc={r.returncode} out={r.stdout}")

    bad_cidrs = ["10.0.0.0/33", "10.0.0.0/abc", "10.0.0.0/-1", "2001:db8::/129", "invalid/24", "1.2.3.4/24/8"]
    for s in bad_cidrs:
        r = run_elf(["--parse-cidr", s])
        check(r.returncode == 1 and json.loads(r.stdout)["status"] == 1, f"bad cidr {s!r}: rc={r.returncode} out={r.stdout}")

    bad_args = [[], ["--unknown"], ["--parse-ip"], ["--lookup", "badip", "10.0.0.0/8=1"], ["--lookup", "10.0.0.1", "noequals"], ["--lookup", "10.0.0.1", "10.0.0.0/8=abc"]]
    for args in bad_args:
        r = run_elf(args)
        check(r.returncode == 1 and json.loads(r.stdout)["status"] == 1, f"bad args {args}: rc={r.returncode} out={r.stdout}")

    print(f"GREENCHAT_GEO_REGION_PARITY_PASS={passed}/{total}")


if __name__ == "__main__":
    main()
