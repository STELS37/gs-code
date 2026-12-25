#!/usr/bin/env python3
import os, struct, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_imagesize.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def make_png(w, h, chunk=b"IHDR", length=24):
    b = bytearray(length)
    b[0:8] = b"\x89PNG\r\n\x1a\n"
    b[8:12] = struct.pack(">I", 13)
    b[12:16] = chunk
    if length >= 24:
        b[16:20] = struct.pack(">I", w)
        b[20:24] = struct.pack(">I", h)
    return bytes(b)

def make_vp8(w, h, bad=False):
    b = bytearray(30)
    b[0:4] = b"RIFF"; b[8:12] = b"WEBP"; b[12:16] = b"VP8 "
    b[23:26] = b"\x00\x01\x2a" if bad else b"\x9d\x01\x2a"
    b[26:28] = struct.pack("<H", w & 0xffff)
    b[28:30] = struct.pack("<H", h & 0xffff)
    return bytes(b)

def make_vp8l(w, h, bad=False):
    b = bytearray(30)
    b[0:4] = b"RIFF"; b[8:12] = b"WEBP"; b[12:16] = b"VP8L"
    b[20] = 0x2e if bad else 0x2f
    bits = ((w - 1) & 0x3fff) | (((h - 1) & 0x3fff) << 14)
    b[21:25] = struct.pack("<I", bits)
    return bytes(b)

def make_vp8x(w, h):
    b = bytearray(30)
    b[0:4] = b"RIFF"; b[8:12] = b"WEBP"; b[12:16] = b"VP8X"
    wm, hm = w - 1, h - 1
    b[24:27] = bytes((wm & 0xff, (wm >> 8) & 0xff, (wm >> 16) & 0xff))
    b[27:30] = bytes((hm & 0xff, (hm >> 8) & 0xff, (hm >> 16) & 0xff))
    return bytes(b)

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr
    cases = [
        (b"", "NULL"),
        (b"not-an-image", "NULL"),
        (make_png(1, 1), "1 1"),
        (make_png(1920, 1080), "1920 1080"),
        (make_png(512, 512, b"IDAT"), "NULL"),
        (make_png(512, 512, b"IHDR", 23), "NULL"),
        (make_vp8(512, 512), "512 512"),
        (make_vp8(0xffff, 0xc123), f"{0x3fff} {0x0123}"),
        (make_vp8(512, 512, True), "NULL"),
        (make_vp8l(1, 1), "1 1"),
        (make_vp8l(16384, 16384), "16384 16384"),
        (make_vp8l(320, 240, True), "NULL"),
        (make_vp8x(1, 1), "1 1"),
        (make_vp8x(4096, 2160), "4096 2160"),
        (make_vp8x(16777216, 16777216), "16777216 16777216"),
    ]
    parity = 0
    for data, exp in cases:
        r = run("--dims", data.hex())
        assert r.returncode == 0 and r.stdout.strip() == exp, (exp, r.stdout.strip())
        parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--dims", "zzz").returncode == 2; neg += 1
    assert run("--dims", "0").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
