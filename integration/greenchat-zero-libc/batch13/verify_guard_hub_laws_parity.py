#!/usr/bin/env python3
"""Differential parity + negative fail-closed suite for gs_greenchat_guard_hub_laws.elf.

Verifies all 8 formal security laws from integration/greenchat/verify-greenchat-guard-hub.mjs
(greenchat-resident-rpc.gs) plus PNG/GIF/JPEG header decoding from
integration/greenchat/verify-greenchat-http-service.mjs under env -i PATH="".
"""
import json
import os
import random
import struct
import subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_guard_hub_laws.elf")


def run_elf(args: list, stdin_bytes: bytes = None):
    proc = subprocess.run([ELF] + args, input=stdin_bytes, env={"PATH": ""}, capture_output=True, check=False)
    return proc.returncode, json.loads(proc.stdout.decode("utf-8").strip())


def make_png(w, h):
    b = bytearray(24)
    b[0:8] = bytes([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])
    struct.pack_into(">I", b, 8, 13)
    b[12:16] = b"IHDR"
    struct.pack_into(">II", b, 16, w, h)
    return bytes(b)


def make_gif(w, h, ver=b"GIF89a"):
    b = bytearray(10)
    b[0:6] = ver
    struct.pack_into("<HH", b, 6, w, h)
    return bytes(b)


def make_jpeg(w, h):
    return bytes([
        0xFF, 0xD8, 0xFF, 0xC0, 0x00, 0x0B, 0x08,
        (h >> 8) & 0xFF, h & 0xFF,
        (w >> 8) & 0xFF, w & 0xFF,
        0x01, 0x01, 0x11, 0x00, 0xFF, 0xD9,
    ])


def py_ssrf_forbidden(b0, b1, b2):
    return int(
        b0 == 0 or b0 == 10 or (b0 == 100 and 64 <= b1 <= 127) or b0 == 127
        or (b0 == 169 and b1 == 254) or (b0 == 172 and 16 <= b1 <= 31)
        or (b0 == 192 and b1 == 0 and b2 in (0, 2)) or (b0 == 192 and b1 == 168)
        or (b0 == 198 and b1 in (18, 19)) or (b0 == 198 and b1 == 51 and b2 == 100)
        or (b0 == 203 and b1 == 0 and b2 == 113) or b0 >= 224
    )


def main():
    passed = 0

    # 1. hub_ssrf_loopback_law
    ssrf_cases = [
        (127, 0, 0, 1), (0, 0, 0, 0), (10, 1, 2, 3), (100, 64, 0, 1), (100, 127, 255, 254),
        (100, 128, 0, 1), (169, 254, 169, 254), (172, 15, 0, 1), (172, 16, 0, 1),
        (172, 31, 255, 255), (172, 32, 0, 1), (192, 0, 0, 1), (192, 0, 2, 1),
        (192, 168, 1, 1), (198, 18, 0, 1), (198, 19, 255, 1), (198, 51, 100, 1),
        (203, 0, 113, 1), (224, 0, 0, 1), (255, 255, 255, 255),
        (8, 8, 8, 8), (1, 1, 1, 1), (46, 225, 216, 1), (77, 222, 0, 1),
    ]
    for b0, b1, b2, b3 in ssrf_cases:
        rc, out = run_elf(["--ssrf", str(b0), str(b1), str(b2), str(b3)])
        assert rc == 0 and out["forbidden"] == py_ssrf_forbidden(b0, b1, b2)
        passed += 1

    # 2. hub_fee_conservation_law (targeted + fuzz)
    rng = random.Random(0x6C4AD13)
    for cls in [0, 1, 2, 3]:
        for fee in [0, 1, 5, 6, 100, 99999, 10**9, rng.randint(1, 0xFFFFFFFF)]:
            rc, out = run_elf(["--fee-split", str(cls), str(fee)])
            assert rc == 0 and out["ok"] is True
            assert out["toFees"] + out["toRevenue"] == fee
            if cls == 3 or fee == 0:
                assert out["toRevenue"] == 0 and out["toFees"] == fee
            else:
                num, den = (2500, 15000) if cls == 1 else (2000, 10000)
                exp_rev = (fee * num) // den
                assert out["toRevenue"] == exp_rev and out["toFees"] == fee - exp_rev
            passed += 1

    # 3. hub_par_swap_zero_tax_law
    for fg in [0, 1]:
        for tg in [0, 1]:
            for amt, bp in [(0, 300), (10000, 0), (10000, 250), (987654, 10000)]:
                rc, out = run_elf(["--econ", str(fg), str(tg), str(amt), str(bp)])
                assert rc == 0 and out["ok"] is True
                if fg == 1 and tg == 1:
                    assert out["parSwap"] == 1 and out["fee"] == 0 and out["net"] == amt
                else:
                    exp_fee = (amt * bp) // 10000
                    assert out["parSwap"] == 0 and out["fee"] == exp_fee and out["net"] == amt - exp_fee
                passed += 1

    # 4. hub_yield_suspended_law
    yield_cases = [
        (1000, 100, 90, 2, 1, 0, 0, 1),
        (1000, 100, 90, 0, 0, 0, 0, 2),
        (99, 100, 90, 1, 0, 0, 0, 3),
        (100, 100, 6, 1, 0, 0, 0, 4),
        (100, 100, 7, 1, 0, 1, 1, 0),
        (100, 100, 30, 1, 0, 1, 2, 0),
        (100, 100, 90, 1, 0, 1, 3, 0),
    ]
    for amt, ms, ld, kyc, susp, ee, et, er in yield_cases:
        rc, out = run_elf(["--yield", str(amt), str(ms), str(ld), str(kyc), str(susp)])
        assert rc == 0 and out == {"ok": True, "eligible": ee, "tier": et, "reason": er}
        passed += 1

    # 5. hub_evm_cap_law
    evm_cases = [
        (10, 50, 20, 21000, 1050000, True, 30, 1050000),
        (10, 50, 20, 21000, 1049999, False, 30, 1050000),
        (10, 50, 50, 1000, 0, True, 50, 50000),
        (60, 50, 10, 21000, 0, False, 0, 0),
        (10, 50, 10, 0, 0, False, 0, 0),
    ]
    for bf, mf, pr, gl, cap, eok, eeff, ecost in evm_cases:
        rc, out = run_elf(["--evm", str(bf), str(mf), str(pr), str(gl), str(cap)])
        assert rc == 0 and out == {"ok": eok, "effPrice": eeff, "maxCost": ecost}
        passed += 1

    # 6. hub_aspect_exact_law
    for w, h, exp in [(100, 2000, 1), (2000, 100, 1), (100, 2001, 0), (2001, 100, 0), (0, 100, 0), (65536, 65536, 0)]:
        rc, out = run_elf(["--aspect", str(w), str(h)])
        assert rc == 0 and out["aspectOk"] == exp
        passed += 1

    # 7. hub_notify_hidden_law
    for mode, hs, hb, ic, es, eb, eg in [
        (0, 1, 1, 0, 0, 0, 1),
        (99, 1, 1, 0, 0, 0, 1),
        (1, 1, 1, 0, 1, 0, 0),
        (2, 1, 1, 1, 1, 0, 0),
        (2, 1, 1, 0, 1, 1, 0),
        (2, 0, 0, 0, 0, 0, 0),
    ]:
        rc, out = run_elf(["--notify", str(mode), str(hs), str(hb), str(ic)])
        assert rc == 0 and out == {"ok": True, "showSender": es, "showBody": eb, "generic": eg}
        passed += 1

    # 8. hub_offgrid_bounds_law
    for kl, ttl, an, exp in [(6, 60, 1, 1), (64, 2592000, 1, 1), (5, 60, 1, 0), (65, 60, 1, 0), (6, 59, 1, 0), (6, 2592001, 1, 0), (12, 300, 0, 0)]:
        rc, out = run_elf(["--offgrid", str(kl), str(ttl), str(an)])
        assert rc == 0 and out["valid"] == exp
        passed += 1

    # 9. HTTP service image header decoding (PNG, GIF87a, GIF89a, JPEG)
    img_cases = [
        (make_png(1920, 1080), "png", 1920, 1080),
        (make_gif(320, 240, b"GIF87a"), "gif", 320, 240),
        (make_gif(512, 512, b"GIF89a"), "gif", 512, 512),
        (make_jpeg(800, 600), "jpeg", 800, 600),
    ]
    for data, fmt, w, h in img_cases:
        rc, out = run_elf(["--image-header"], stdin_bytes=data)
        assert rc == 0 and out == {"ok": True, "format": fmt, "width": w, "height": h}
        passed += 1

    # 10. Negative fail-closed tests
    neg_cases = [
        ("missing_cmd", [], None),
        ("unknown_cmd", ["--nope"], None),
        ("bad_ipv4_octet", ["--ssrf", "256", "0", "0", "1"], None),
        ("bad_fee_class", ["--fee-split", "4", "100"], None),
        ("bad_econ_bp", ["--econ", "0", "0", "100", "10001"], None),
        ("bad_png_zero", ["--image-header"], make_png(0, 100)),
        ("bad_magic", ["--image-header"], b"NOT_AN_IMAGE"),
        ("truncated_jpeg", ["--image-header"], b"\xff\xd8\xff\xc0\x00"),
    ]
    for label, args, sin in neg_cases:
        rc, out = run_elf(args, stdin_bytes=sin)
        assert rc != 0 and out["ok"] is False, f"neg {label} passed unexpectedly: {rc} {out}"
        passed += 1

    print(f"GREENCHAT_GUARD_HUB_LAWS_PARITY_PASS={passed}/{passed}")


if __name__ == "__main__":
    main()
