#!/usr/bin/env python3
import ipaddress, os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_geo_region.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def ref_parse(raw):
    s = raw.strip().split("%", 1)[0]
    if s.lower().startswith("::ffff:"):
        s = s[7:]
    parts = s.split(".")
    if len(parts) != 4:
        return "ERR"
    val = 0
    for p in parts:
        if not p.isdigit() or not all('0' <= c <= '9' for c in p):
            return "ERR"
        if len(p) > 1 and p[0] == '0':
            return "ERR"
        n = int(p)
        if n > 255:
            return "ERR"
        val = (val << 8) | n
    return str(val)

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr
    parity = 0
    for ip in ["5.16.0.0", "5.31.255.255", "5.32.0.0", "77.222.100.5", "  ::FFFF:46.225.220.9%eth0  ",
               "::ffff:8.8.8.8", "0.0.0.0", "255.255.255.255", "01.2.3.4", "256.1.1.1", "1.2.3",
               "1.2.3.4.5", "unknown", ""]:
        exp = ref_parse(ip)
        r = run("--parse-v4", ip)
        assert r.returncode == 0 and r.stdout.strip() == exp, (ip, exp, r.stdout.strip())
        parity += 1
    net_ru = int(ipaddress.IPv4Address("5.16.0.0"))
    for ip, bits, exp in [
        ("5.16.0.0", 12, "1"), ("5.31.255.255", 12, "1"), ("5.32.0.0", 12, "0"),
        ("::ffff:5.20.1.2%eth0", 12, "1"), ("1.2.3.4", 0, "1"), ("5.16.0.1", 32, "0"),
        ("5.16.0.0", 32, "1"), ("bad", 12, "0"), ("5.16.0.0", 33, "0"),
    ]:
        r = run("--match-v4", ip, str(net_ru), str(bits))
        assert r.returncode == 0 and r.stdout.strip() == exp, (ip, bits, exp, r.stdout.strip())
        parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--match-v4", "5.16.0.0", "bad", "12").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
