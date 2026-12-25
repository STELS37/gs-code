#!/usr/bin/env python3
import ipaddress
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_netguard.elf")


def run_elf(*args):
    env = {"PATH": ""}
    proc = subprocess.run([ELF, *args], capture_output=True, text=True, env=env, timeout=10)
    return proc.returncode, proc.stdout.strip(), proc.stderr.strip()


def v4_forb(b0, b1, b2):
    return (
        b0 == 0
        or b0 == 10
        or (b0 == 100 and 64 <= b1 <= 127)
        or b0 == 127
        or (b0 == 169 and b1 == 254)
        or (b0 == 172 and 16 <= b1 <= 31)
        or (b0 == 192 and b1 == 0 and b2 == 0)
        or (b0 == 192 and b1 == 0 and b2 == 2)
        or (b0 == 192 and b1 == 168)
        or (b0 == 198 and b1 in (18, 19))
        or (b0 == 198 and b1 == 51 and b2 == 100)
        or (b0 == 203 and b1 == 0 and b2 == 113)
        or b0 >= 224
    )


def ref_forbidden(raw: str) -> int:
    if not raw or len(raw) > 64:
        return 1
    eff = raw.split("%", 1)[0]
    if not eff or len(eff) > 45:
        return 1
    if ":" in eff:
        try:
            addr = ipaddress.IPv6Address(eff)
        except ValueError:
            return 1
        b = addr.packed
        w0 = int.from_bytes(b[0:4], "big")
        w1 = int.from_bytes(b[4:8], "big")
        w2 = int.from_bytes(b[8:12], "big")
        w3 = int.from_bytes(b[12:16], "big")
        if w0 == 0 and w1 == 0 and w2 == 0 and w3 in (0, 1):
            return 1
        if b[0] == 254 and (b[1] & 192) == 128:
            return 1
        if (b[0] & 254) == 252:
            return 1
        if b[0] == 255:
            return 1
        if w0 == 0x01000000 and w1 == 0:
            return 1
        if w0 == 0x0064FF9B and b[4] == 0 and b[5] == 1:
            return 1
        if w0 == 0x20010002 and b[4] == 0 and b[5] == 0:
            return 1
        if w0 == 0x20010DB8:
            return 1
        if b[0] == 32 and b[1] == 1 and b[2] == 0 and (b[3] & 240) == 32:
            return 1
        if b[0] == 254 and (b[1] & 192) == 192:
            return 1
        if b[0] == 32 and b[1] == 2:
            return 1 if v4_forb(b[2], b[3], b[4]) else 0
        if w0 == 0 and w1 == 0 and w2 == 65535:
            return 1 if v4_forb(b[12], b[13], b[14]) else 0
        if w0 == 0x0064FF9B and w1 == 0 and w2 == 0:
            return 1 if v4_forb(b[12], b[13], b[14]) else 0
        if w0 == 0 and w1 == 0 and w2 == 0:
            return 1 if v4_forb(b[12], b[13], b[14]) else 0
        return 0
    else:
        parts = eff.split(".")
        if len(parts) != 4:
            return 1
        octets = []
        for p in parts:
            if not p or not p.isdigit() or len(p) > 3:
                return 1
            if len(p) > 1 and p[0] == "0":
                return 1
            v = int(p)
            if v > 255:
                return 1
            octets.append(v)
        return 1 if v4_forb(octets[0], octets[1], octets[2]) else 0


def main():
    passed = 0
    total = 0

    def check(cond, desc):
        nonlocal passed, total
        total += 1
        if cond:
            passed += 1
        else:
            print(f"FAIL: {desc}", file=sys.stderr)

    # 1. Selftest
    rc, out, err = run_elf("--selftest")
    check(rc == 0 and out == '{"selftest_pass":8,"selftest_total":8}', f"selftest rc={rc} out={out} err={err}")

    # 2. Comprehensive IPv4 + IPv6 + zone + fail-closed cases
    cases = [
        # Public allowed IPv4
        "1.1.1.1", "8.8.8.8", "9.255.255.255", "11.0.0.1", "100.63.255.255",
        "100.128.0.0", "172.15.255.255", "172.32.0.0", "192.0.1.1", "192.0.3.1",
        "192.167.255.255", "192.169.0.1", "198.17.255.255", "198.20.0.1",
        "198.51.99.255", "203.0.112.1", "223.255.255.255",
        # Forbidden IPv4 (all CIDRs)
        "0.0.0.0", "0.255.255.255", "10.0.0.1", "10.255.255.255",
        "100.64.0.1", "100.127.255.255", "127.0.0.1", "127.255.255.254",
        "169.254.169.254", "172.16.0.1", "172.31.255.255",
        "192.0.0.1", "192.0.2.1", "192.168.1.1",
        "198.18.0.1", "198.19.255.255", "198.51.100.1",
        "203.0.113.1", "224.0.0.1", "239.255.255.255", "240.0.0.1", "255.255.255.255",
        # Public allowed IPv6
        "2606:4700:4700::1111", "2001:4860:4860::8888",
        "2002:0808:0808::1", "::ffff:8.8.8.8", "64:ff9b::8.8.8.8", "::8.8.8.8",
        # Forbidden IPv6
        "::", "::1", "fe80::1", "febf::1", "fc00::1", "fd00::1", "ff02::1",
        "100::1", "64:ff9b:1::1", "2001:2::1", "2001:db8::1",
        "2001:20::1", "2001:2f::1", "fec0::1",
        "2002:7f00:0001::1", "2002:0a00:0001::1", "2002:c0a8:0101::1",
        "::ffff:127.0.0.1", "::ffff:169.254.169.254", "::ffff:10.0.0.1",
        "64:ff9b::127.0.0.1", "64:ff9b::192.168.1.1",
        "::127.0.0.1", "::10.0.0.1",
        # Zone IDs
        "fe80::1%eth0", "2606:4700:4700::1111%eth0", "%eth0",
        # Malformed / fail-closed
        "", " ", "localhost", "1.2.3", "1.2.3.4.5", "256.0.0.1", "01.2.3.4",
        "00.0.0.0", "1.02.3.4", "1.2.3.4/", ":1:2:3:4:5:6:7", "1:2:3:4:5:6:7:",
        "1::2::3", "1:2:3:4:5:6:7:8:9", "gggg::1", "12345::1",
        "2001:db8::1" + "0" * 60,
        "::ffff:999.0.0.1", "::ffff:01.0.0.1",
    ]

    for ip in cases:
        exp = ref_forbidden(ip)
        rc, out, err = run_elf("--check", ip)
        check(rc == 0 and out == f'{{"status":1,"forbidden":{exp}}}', f"check {ip!r} rc={rc} out={out} exp={exp}")

    # 3. Batch mode test
    batch_ips = ["8.8.8.8", "127.0.0.1", "2606:4700:4700::1111", "::1", "010.0.0.1", "::ffff:169.254.169.254"]
    exp_list = ",".join(str(ref_forbidden(x)) for x in batch_ips)
    rc, out, err = run_elf("--batch", *batch_ips)
    check(rc == 0 and out == f'{{"status":1,"results":[{exp_list}]}}', f"batch rc={rc} out={out} exp={exp_list}")

    print(f"PARITY {passed}/{total} PASS")
    return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(main())
