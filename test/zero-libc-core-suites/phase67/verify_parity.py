#!/usr/bin/env python3
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_raster_image_core_harness.elf")


def run(args):
    p = subprocess.run(
        [ELF] + args,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=False,
    )
    return p.returncode, p.stdout.strip()


def round_div(n, d):
    return (2 * n + d) // (2 * d)


def py_axis(x, src, dst):
    n = (2 * x + 1) * src - dst
    d = 2 * dst
    if n <= 0:
        return 0, 0
    if n >= (src - 1) * d:
        return src - 1, 0
    return n // d, ((n % d) * 65536) // d


def py_bilinear(c0, a0, c1, a1, c2, a2, c3, a3, fx, fy):
    ws = [(65536 - fx) * (65536 - fy), fx * (65536 - fy), (65536 - fx) * fy, fx * fy]
    cs = [c0, c1, c2, c3]
    aa = [a0, a1, a2, a3]
    alpha = sum(a * w for a, w in zip(aa, ws))
    a = round_div(alpha, 4294967296)
    if a == 0:
        return 0, 0
    c = round_div(sum(c * a * w for c, a, w in zip(cs, aa, ws)), alpha)
    return c, a


def py_composite(sc, sa, dc, da, op):
    cov = sa * op
    if cov == 0:
        return dc, da
    total = cov * 255 + da * (65025 - cov)
    a = round_div(total, 65025)
    if a == 0:
        return 0, 0
    c = round_div(sc * cov * 255 + dc * da * (65025 - cov), total)
    return c, a


def check(name, args, exp_rc, exp_out):
    rc, out = run(args)
    if rc != exp_rc or out != exp_out:
        print(f"FAIL {name}: rc={rc} (exp {exp_rc}) out={out!r} (exp {exp_out!r})")
        return False
    return True


def main():
    cases = [
        ("selftest", ["--selftest"], 0, "SELFTEST_PASS native_raster_image=8/8"),
        # 1. axis_q16
        ("axis_id", ["axis_q16", "0", "4", "4"], 0, f"PASS idx={py_axis(0,4,4)[0]} frac={py_axis(0,4,4)[1]}"),
        ("axis_up_1", ["axis_q16", "1", "2", "4"], 0, f"PASS idx={py_axis(1,2,4)[0]} frac={py_axis(1,2,4)[1]}"),
        ("axis_up_3", ["axis_q16", "3", "2", "4"], 0, f"PASS idx={py_axis(3,2,4)[0]} frac={py_axis(3,2,4)[1]}"),
        ("axis_down", ["axis_q16", "2", "13", "7"], 0, f"PASS idx={py_axis(2,13,7)[0]} frac={py_axis(2,13,7)[1]}"),
        ("axis_oob", ["axis_q16", "4", "4", "4"], 2, "ERR=bad_args"),
        # 2. All 8 EXIF orientations
        ("ori_1", ["orient", "5", "3", "1", "1", "2"], 0, "PASS sx=1 sy=2"),
        ("ori_2", ["orient", "5", "3", "2", "1", "2"], 0, "PASS sx=3 sy=2"),
        ("ori_3", ["orient", "5", "3", "3", "1", "2"], 0, "PASS sx=3 sy=0"),
        ("ori_4", ["orient", "5", "3", "4", "1", "2"], 0, "PASS sx=1 sy=0"),
        ("ori_5", ["orient", "5", "3", "5", "1", "2"], 0, "PASS sx=2 sy=1"),
        ("ori_6", ["orient", "5", "3", "6", "1", "2"], 0, "PASS sx=2 sy=1"),
        ("ori_7", ["orient", "5", "3", "7", "1", "2"], 0, "PASS sx=2 sy=1"),
        ("ori_8", ["orient", "5", "3", "8", "1", "2"], 0, "PASS sx=2 sy=1"),
        ("ori_bad", ["orient", "5", "3", "9", "0", "0"], 2, "ERR=bad_args"),
        # 3. Nearest-neighbor resize + orientation
        ("near_1", ["nearest", "4", "2", "2", "4", "5", "1", "2"], 0, "PASS sx=2 sy=1"),
        ("near_bad", ["nearest", "4", "2", "2", "4", "1", "2", "0"], 2, "ERR=bad_args"),
        # 4. Premultiplied bilinear
        ("bilin_mid", ["bilinear", "100", "255", "200", "255", "100", "255", "200", "255", "32768", "32768"], 0,
         f"PASS c={py_bilinear(100,255,200,255,100,255,200,255,32768,32768)[0]} a={py_bilinear(100,255,200,255,100,255,200,255,32768,32768)[1]}"),
        ("bilin_premul", ["bilinear", "255", "128", "0", "64", "200", "255", "50", "0", "16384", "49152"], 0,
         f"PASS c={py_bilinear(255,128,0,64,200,255,50,0,16384,49152)[0]} a={py_bilinear(255,128,0,64,200,255,50,0,16384,49152)[1]}"),
        ("bilin_zero_a", ["bilinear", "255", "0", "255", "0", "255", "0", "255", "0", "32768", "32768"], 0, "PASS c=0 a=0"),
        ("bilin_bad_fx", ["bilinear", "0", "0", "0", "0", "0", "0", "0", "0", "70000", "0"], 2, "ERR=bad_args"),
        # 5. Porter-Duff source-over composite
        ("comp_half", ["composite", "200", "255", "50", "255", "128"], 0,
         f"PASS c={py_composite(200,255,50,255,128)[0]} a={py_composite(200,255,50,255,128)[1]}"),
        ("comp_semi", ["composite", "240", "180", "20", "100", "200"], 0,
         f"PASS c={py_composite(240,180,20,100,200)[0]} a={py_composite(240,180,20,100,200)[1]}"),
        ("comp_zero_op", ["composite", "240", "180", "20", "100", "0"], 0, "PASS c=20 a=100"),
        ("comp_bad_op", ["composite", "240", "180", "20", "100", "256"], 2, "ERR=bad_args"),
        # CLI negative checks
        ("missing_cmd", [], 2, "ERR=missing_cmd"),
        ("unknown_cmd", ["invalid"], 2, "ERR=unknown_cmd"),
    ]

    ok = 0
    for name, args, exp_rc, exp_out in cases:
        if check(name, args, exp_rc, exp_out):
            ok += 1
    total = len(cases)
    print(f"PARITY_PASS {ok}/{total}")
    return 0 if ok == total else 1


if __name__ == "__main__":
    sys.exit(main())
