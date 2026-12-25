#!/usr/bin/env python3
"""Differential parity verifier for batch48 (verify-netguard.mjs)."""
import ipaddress, os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_netguard.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

V4_FORB = [
    ("0.0.0.0", 8), ("10.0.0.0", 8), ("100.64.0.0", 10), ("127.0.0.0", 8),
    ("169.254.0.0", 16), ("172.16.0.0", 12), ("192.0.0.0", 24), ("192.0.2.0", 24),
    ("192.168.0.0", 16), ("198.18.0.0", 15), ("198.51.100.0", 24), ("203.0.113.0", 24),
    ("224.0.0.0", 4), ("240.0.0.0", 4),
]
V4_NETS = [ipaddress.IPv4Network(f"{a}/{p}") for a, p in V4_FORB]
V6_NETS = [ipaddress.IPv6Network(x) for x in [
    "::/128", "::1/128", "fe80::/10", "fc00::/7", "ff00::/8",
    "100::/64", "64:ff9b:1::/48", "2001:2::/48", "2001:db8::/32",
    "2001:20::/28", "fec0::/10",
]]

def is_forb_v4_int(n):
    addr = ipaddress.IPv4Address(n)
    return any(addr in net for net in V4_NETS)

def oracle(s):
    if not s or s != s.strip(): return 1
    ip = s.split("%", 1)[0]
    if not ip: return 1
    try:
        obj = ipaddress.ip_address(ip)
    except ValueError:
        return 1
    if isinstance(obj, ipaddress.IPv4Address):
        return 1 if any(obj in net for net in V4_NETS) else 0
    if any(obj in net for net in V6_NETS): return 1
    b = obj.packed
    if b[0] == 0x20 and b[1] == 0x02:
        return 1 if is_forb_v4_int(int.from_bytes(b[2:6], "big")) else 0
    if b[:10] == b"\x00" * 10 and b[10:12] == b"\xff\xff":
        return 1 if is_forb_v4_int(int.from_bytes(b[12:16], "big")) else 0
    if b[:12] == b"\x00\x64\xff\x9b" + b"\x00" * 8:
        return 1 if is_forb_v4_int(int.from_bytes(b[12:16], "big")) else 0
    if b[:12] == b"\x00" * 12:
        return 1 if is_forb_v4_int(int.from_bytes(b[12:16], "big")) else 0
    return 0

CASES = [
    "1.1.1.1", "8.8.8.8", "9.9.9.9", "93.184.216.34", "100.63.255.255", "100.128.0.0",
    "172.15.255.255", "172.32.0.0", "192.0.1.1", "192.0.3.1", "192.167.255.255",
    "192.169.0.1", "198.17.255.255", "198.20.0.1", "198.51.99.255", "198.51.101.1",
    "203.0.112.255", "203.0.114.1", "223.255.255.255",
    "0.0.0.0", "0.255.255.255", "10.0.0.1", "10.255.255.255", "100.64.0.0",
    "100.127.255.255", "127.0.0.1", "127.255.255.254", "169.254.0.1", "169.254.169.254",
    "172.16.0.0", "172.31.255.255", "192.0.0.1", "192.0.2.1", "192.168.0.1",
    "192.168.255.255", "198.18.0.0", "198.19.255.255", "198.51.100.1", "203.0.113.1",
    "224.0.0.1", "239.255.255.255", "240.0.0.1", "255.255.255.255",
    "2001:4860:4860::8888", "2606:4700:4700::1111", "2a00:1450:4001:800::200e",
    "2001:0db7:ffff::1", "2001:0db9::1", "2001:0030::1", "2001:0002:0001::1",
    "2002:0808:0808::1", "2002:0101:0101::1", "::ffff:8.8.8.8", "::ffff:0808:0808",
    "64:ff9b::8.8.8.8", "64:ff9b::1.1.1.1", "::8.8.8.8", "100:0:0:1::1",
    "2001:4860:4860:0:0:0:0:8888",
    "::", "0:0:0:0:0:0:0:0", "::1", "0:0:0:0:0:0:0:1", "fe80::1", "febf:ffff::1",
    "fc00::1", "fd12:3456:789a::1", "ff02::1", "ffff::1", "100::1", "100::ffff:ffff",
    "64:ff9b:1::1", "2001:2::1", "2001:db8::1", "2001:db8:ffff::1", "2001:20::1",
    "2001:2f:ffff::1", "fec0::1", "feff::1", "2002:7f00:0001::1", "2002:0a00:0001::1",
    "2002:a9fe:a9fe::1", "2002:c0a8:0101::1", "::ffff:127.0.0.1", "::ffff:169.254.169.254",
    "::ffff:10.0.0.1", "::ffff:7f00:1", "64:ff9b::127.0.0.1", "64:ff9b::10.0.0.1",
    "64:ff9b::192.168.1.1", "::127.0.0.1", "::10.0.0.1",
    "", "localhost", "example.com", "010.0.0.1", "01.2.3.4", "1.2.3.04", "256.1.1.1",
    "1.2.3", "1.2.3.4.5", "1.2.3.4:80", " 8.8.8.8", "8.8.8.8 ", "::1::2", ":1", "1:",
    "2001:4860:4860::8888%eth0", "fe80::1%eth0", "gggg::1", "1:2:3:4:5:6:7:8:9",
    "1:2:3:4:5:6:7", "::ffff:01.2.3.4", "::ffff:256.0.0.1", "1:2:3:4:5:6:7::8",
    "1:2:3:4:5:6:7:8::", "::1.2.3.4:5", "0x7f000001", "2130706433",
]

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr
    checked = 0
    for ip in CASES:
        res = run("--check", ip)
        exp = str(oracle(ip))
        assert res.returncode == 0 and res.stdout.strip() == exp, (ip, res.stdout, exp)
        checked += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--check").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
