#!/usr/bin/env python3
import os
import struct
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_gc_batch11_validators.elf")
EMPTY_ENV = {"PATH": ""}

def run(args):
    return subprocess.run([ELF] + [str(a) for a in args], env=EMPTY_ENV, capture_output=True, text=True)

def expect_eq(name, args, expected):
    r = run(args)
    if r.returncode != 0 or r.stdout.strip() != str(expected):
        print(f"FAIL {name}: rc={r.returncode} stdout={r.stdout!r} stderr={r.stderr!r} expected={expected!r}")
        sys.exit(1)

def expect_fail(name, args, rc=2):
    r = run(args)
    if r.returncode != rc:
        print(f"FAIL {name}: rc={r.returncode} expected_rc={rc} stdout={r.stdout!r} stderr={r.stderr!r}")
        sys.exit(1)

def main():
    # 1. chain-destination.gs parity
    cd_cases = [
        (["1", "1", "0", "0", "0", " TAddr123 ", "", "", ""], "OK 0 0 0"),
        (["1", "1", "1", "0", "0", "TAddr123", " memo-1 ", "", ""], "OK 1 0 1"),
        (["1", "1", "0", "1", "0", "rDest", "", "12345", ""], "OK 0 1 1"),
        (["1", "1", "0", "1", "1", "rDest", "", "0", "qrpayload"], "OK 0 1 2"),
        (["1", "1", "0", "0", "1", "TAddr", "", "", " TAddr "], "OK 0 0 0"),
        (["1", "1", "0", "0", "1", "TAddr", "", "", "other-qr"], "OK 0 0 2"),
        (["1", "2", "0", "0", "0", "TAddr", "", "", ""], "ERR 1"),
        (["1", "0", "0", "0", "0", "", "", "", ""], "ERR 2"),
        (["1", "1", "0", "0", "0", "   ", "", "", ""], "ERR 1"),
        (["0", "1", "0", "0", "0", "TAddr", "", "", ""], "ERR 3"),
        (["1", "1", "2", "0", "0", "TAddr", "", "", ""], "ERR 4"),
        (["1", "1", "0", "2", "0", "TAddr", "", "", ""], "ERR 5"),
        (["1", "1", "1", "1", "0", "TAddr", "m", "1", ""], "ERR 6"),
        (["1", "1", "0", "1", "0", "TAddr", "", "0123", ""], "ERR 7"),
        (["1", "1", "0", "1", "0", "TAddr", "", "12a3", ""], "ERR 7"),
        (["1", "1", "0", "0", "2", "TAddr", "", "", ""], "ERR 8"),
    ]
    for i, (args, exp) in enumerate(cd_cases):
        expect_eq(f"cd_{i}", ["chain-dest"] + args, exp)
    print(f"CHAIN_DEST={len(cd_cases)}/{len(cd_cases)} PASS")

    # 2. imagesize.gs parity
    png_hdr = bytes([137, 80, 78, 71, 13, 10, 26, 10]) + struct.pack(">I", 13) + b"IHDR" + struct.pack(">II", 640, 480)
    vp8_hdr = b"RIFF" + b"\x00" * 4 + b"WEBPVP8 " + b"\x00" * 7 + bytes([157, 1, 42]) + struct.pack("<HH", 320, 240)
    bits = ((100 - 1) & 16383) | (((50 - 1) & 16383) << 14)
    vp8l_hdr = b"RIFF" + b"\x00" * 4 + b"WEBPVP8L" + b"\x00" * 4 + bytes([47]) + struct.pack("<I", bits) + b"\x00" * 5
    vp8x_w = (1280 - 1).to_bytes(3, "little")
    vp8x_h = (720 - 1).to_bytes(3, "little")
    vp8x_hdr = b"RIFF" + b"\x00" * 4 + b"WEBPVP8X" + b"\x00" * 8 + vp8x_w + vp8x_h
    bad_hdr = b"GIF89a" + b"\x00" * 24
    img_cases = [
        (png_hdr, "1 640 480"),
        (vp8_hdr, "2 320 240"),
        (vp8l_hdr, "2 100 50"),
        (vp8x_hdr, "2 1280 720"),
        (bad_hdr, "0 0 0"),
        (b"", "0 0 0"),
    ]
    for i, (raw, exp) in enumerate(img_cases):
        expect_eq(f"img_{i}", ["imagesize", raw.hex()], exp)
    print(f"IMAGESIZE={len(img_cases)}/{len(img_cases)} PASS")

    # 3. netguard.gs parity (IPv4, IPv6, mapped, 6to4, NAT64, zone-id, invalid)
    ng_cases = [
        ("8.8.8.8", "0"),
        ("1.1.1.1", "0"),
        ("0.0.0.0", "1"),
        ("10.0.0.1", "1"),
        ("100.64.0.1", "1"),
        ("100.128.0.1", "0"),
        ("127.0.0.1", "1"),
        ("169.254.169.254", "1"),
        ("172.16.0.1", "1"),
        ("172.32.0.1", "0"),
        ("192.0.2.1", "1"),
        ("192.168.1.1", "1"),
        ("198.18.0.1", "1"),
        ("203.0.113.5", "1"),
        ("224.0.0.1", "1"),
        ("01.2.3.4", "1"),           # leading zero -> invalid -> forbidden
        ("999.1.1.1", "1"),          # invalid -> forbidden
        ("::", "1"),
        ("::1", "1"),
        ("fe80::1%eth0", "1"),
        ("fc00::1", "1"),
        ("ff02::1", "1"),
        ("2001:db8::1", "1"),
        ("2606:4700:4700::1111", "0"),
        ("::ffff:127.0.0.1", "1"),
        ("::ffff:8.8.8.8", "0"),
        ("64:ff9b::8.8.8.8", "0"),
        ("64:ff9b::10.0.0.1", "1"),
        ("2002:7f00:0001::1", "1"),  # 6to4 127.0.0.1
        ("2002:0808:0808::1", "0"),  # 6to4 8.8.8.8
        ("not-an-ip", "1"),
    ]
    for i, (ip, exp) in enumerate(ng_cases):
        expect_eq(f"ng_{i}", ["netguard", ip], exp)
    print(f"NETGUARD={len(ng_cases)}/{len(ng_cases)} PASS")

    # 4. Adversarial / negative fail-closed tests
    expect_fail("no_args", [])
    expect_fail("unknown_cmd", ["bogus"])
    expect_fail("bad_argc_ng", ["netguard"])
    expect_fail("bad_argc_cd", ["chain-dest", "1"])
    print("ADVERSARIAL=4/4 PASS")

    total = len(cd_cases) + len(img_cases) + len(ng_cases) + 4
    print(f"TOTAL={total}/{total} PASS")

if __name__ == "__main__":
    main()
