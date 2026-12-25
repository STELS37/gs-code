#!/usr/bin/env python3
import hashlib
import os
import struct
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_imagesize.elf")


def run(*args):
    p = subprocess.run([ELF, *args], capture_output=True, text=True, env={"PATH": ""}, timeout=10)
    return p.returncode, p.stdout.strip()


def main():
    png = b"\x89PNG\r\n\x1a\n" + struct.pack(">I", 13) + b"IHDR" + struct.pack(">II", 640, 480)
    vp8 = b"RIFF\x00\x00\x00\x00WEBP" + b"VP8 " + b"\x00" * 7 + bytes([157, 1, 42]) + struct.pack("<HH", 320, 240)
    bits = (199) | (99 << 14)
    vp8l = b"RIFF\x00\x00\x00\x00WEBP" + b"VP8L" + b"\x00" * 4 + bytes([47]) + struct.pack("<I", bits) + b"\x00" * 5
    vp8x = b"RIFF\x00\x00\x00\x00WEBP" + b"VP8X" + b"\x00" * 8 + (99).to_bytes(3, "little") + (49).to_bytes(3, "little")

    p_ok = 0
    for args, erc, eout in [
        (["--selftest"], 0, "SELFTEST_OK=3/3"),
        (["hex", png.hex()], 0, "1,640,480"),
        (["hex", vp8.hex()], 0, "2,320,240"),
        (["hex", vp8l.hex()], 0, "2,200,100"),
        (["hex", vp8x.hex()], 0, "2,100,50"),
    ]:
        rc, out = run(*args)
        assert rc == erc and out == eout, (args, rc, out, erc, eout)
        p_ok += 1

    neg_ok = 0
    for args, erc in [
        ([], 2),
        (["hex", "zz"], 2),
        (["hex", png[:10].hex()], 1),
        (["hex", b"NOT_AN_IMAGE" .ljust(32, b"\x00").hex()], 1),
    ]:
        rc, _ = run(*args)
        assert rc == erc, (args, rc, erc)
        neg_ok += 1

    files = ["build.sh", "gs_greenchat_imagesize.c", "gs_greenchat_imagesize.elf", "verify_imagesize_parity.py"]
    lines = [f"{hashlib.sha256(open(os.path.join(DIR, fn), 'rb').read()).hexdigest()}  {fn}\n" for fn in files]
    open(os.path.join(DIR, "SHA256SUMS"), "w").writelines(lines)
    chk = subprocess.run(["sha256sum", "-c", "SHA256SUMS"], cwd=DIR, capture_output=True, text=True)
    assert chk.returncode == 0, chk.stdout + chk.stderr

    ph = subprocess.run(["readelf", "-l", ELF], capture_output=True, text=True).stdout
    sh = subprocess.run(["readelf", "-S", ELF], capture_output=True, text=True).stdout
    dyn = subprocess.run(["readelf", "-d", ELF], capture_output=True, text=True).stdout
    interp = ph.count("INTERP")
    dyn_sec = sh.count("DYNAMIC")
    needed = dyn.count("NEEDED")
    assert interp == 0 and dyn_sec == 0 and needed == 0
    print(f"IMAGESIZE size={os.path.getsize(ELF)} PARITY_OK={p_ok} NEG_OK={neg_ok} SHA256SUMS={len(files)}/{len(files)} INTERP={interp} DYN_SEC={dyn_sec} NEEDED={needed}")


if __name__ == "__main__":
    sys.exit(main())
