#!/usr/bin/env python3
"""Differential parity + negative fail-closed suite for Phase 44:
test/native-machine-riscv.test.mjs -> native_machine_riscv_core_harness.elf
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_machine_riscv_core_harness.elf")


def run_elf(*args):
    env = {"PATH": ""}
    return subprocess.run([ELF, *args], env=env, capture_output=True, text=True)


def addi_ref(d, s, n):
    return f"0x{(((n & 0xfff) * 0x100000 + s * 0x8000 + d * 0x80 + 0x13) & 0xffffffff):08x}"


def lui_ref(d, hi):
    return f"0x{(((hi & 0xfffff) * 4096 + d * 128 + 55) & 0xffffffff):08x}"


def jal_ref(link, delta):
    v = delta & 0x1fffff
    w = (
        (((v >> 20) & 1) << 31)
        | (((v >> 1) & 1023) << 21)
        | (((v >> 11) & 1) << 20)
        | (((v >> 12) & 255) << 12)
        | (link << 7)
        | 0x6f
    ) & 0xffffffff
    return f"0x{w:08x}"


def main():
    cases = []

    def check(name, expected_rc, expected_out, *args):
        r = run_elf(*args)
        actual_out = r.stdout.strip()
        ok = (r.returncode == expected_rc) and (actual_out == expected_out)
        cases.append((name, ok, r.returncode, expected_rc, actual_out, expected_out))

    # ABI checks (1 positive + 2 negative)
    check("abi_ok", 0, "OK", "abi-check", "1", "8", "10", "16")
    check("abi_bad_args", 1, "ERR_ABI", "abi-check", "1", "6", "10", "16")
    check("abi_bad_align", 1, "ERR_ABI", "abi-check", "1", "8", "10", "8")

    # ADDI encoder parity
    for rd, rs1, imm in [(2, 2, -16), (2, 2, 16), (10, 0, 93), (9, 2, 0), (17, 0, 93)]:
        check(f"addi_{rd}_{rs1}_{imm}", 0, addi_ref(rd, rs1, imm), "enc-addi", str(rd), str(rs1), str(imm))

    # LUI encoder parity
    for rd, hi in [(5, 0x12345), (8, 0x31416), (10, 0xfffff)]:
        check(f"lui_{rd}_{hi}", 0, lui_ref(rd, hi), "enc-lui", str(rd), str(hi))

    # LI split parity (matches JS Math.floor((v+2048)/4096))
    for rd, val in [(10, 0), (10, 93), (8, 0x31415926), (5, -2147483648), (5, 2147483647), (6, -4096)]:
        hi = (val + 2048) // 4096
        lo = val - hi * 4096
        if hi == 0:
            exp = f"{hi} {lo} {addi_ref(rd, 0, lo)}"
        elif lo == 0:
            exp = f"{hi} {lo} {lui_ref(rd, hi)}"
        else:
            exp = f"{hi} {lo} {lui_ref(rd, hi)} {addi_ref(rd, rd, lo)}"
        check(f"li_{rd}_{val}", 0, exp, "enc-li", str(rd), str(val))

    # SW / LW exact fixture encodings
    check("sw_6_5_0", 0, "0x0062a023", "enc-sw", "6", "5", "0")
    check("lw_6_5_0", 0, "0x0002a303", "enc-lw", "6", "5", "0")
    check("sw_10_2_0", 0, "0x00a12023", "enc-sw", "10", "2", "0")
    check("lw_10_2_0", 0, "0x00012503", "enc-lw", "10", "2", "0")

    # JAL encoder parity + negative bounds
    for link, delta in [(1, 8), (0, -16), (1, 1024), (0, -1048576), (1, 1048572)]:
        check(f"jal_{link}_{delta}", 0, jal_ref(link, delta), "enc-jal", str(link), str(delta))
    check("jal_oob_pos", 1, "ERR_JAL_RANGE", "enc-jal", "1", "1048576")
    check("jal_oob_neg", 1, "ERR_JAL_RANGE", "enc-jal", "1", "-1048578")
    check("jal_unaligned", 1, "ERR_JAL_RANGE", "enc-jal", "1", "5")

    # Static frame verifier: 1 valid + 8 negative fail-closed rejections
    check("frame_valid", 0, "OK 16", "verify-frame", "5",
          "0xff010113", "0x00a12023", "0x00012503", "0x01010113", "0x00008067")
    check("frame_uninit_slot", 1, "ERR 6", "verify-frame", "5",
          "0xff010113", "0x00a12023", "0x00412503", "0x01010113", "0x00008067")
    check("frame_outside", 1, "ERR 5", "verify-frame", "5",
          "0xff010113", "0x00a12023", "0x01012503", "0x01010113", "0x00008067")
    check("frame_unbalanced_sp", 1, "ERR 3", "verify-frame", "4",
          "0xff010113", "0x00a12023", "0x00012503", "0x00008067")
    check("frame_clobber_s0", 1, "ERR 8", "verify-frame", "6",
          "0xff010113", "0x00a12023", "0x00000413", "0x00012503", "0x01010113", "0x00008067")
    check("frame_wrong_retval", 1, "ERR 9", "verify-frame", "5",
          "0xff010113", "0x00a12023", "0x00000513", "0x01010113", "0x00008067")
    check("frame_outside_priv_stack", 1, "ERR 7", "verify-frame", "4",
          "0xff010113", "0x00052503", "0x01010113", "0x00008067")
    check("frame_trailing_bytes", 1, "ERR 2", "verify-frame", "2",
          "0x00008067", "0x00008067")
    check("frame_no_ret", 1, "ERR 1", "verify-frame", "2",
          "0xff010113", "0x01010113")

    # Closed-form state recurrence projections
    for n in [0, 1, 2, 10, 100]:
        s2 = n * (n - 1) * (2 * n - 1) // 6
        check(f"proj_pos_{n}", 0, str(3 * n * (n - 1) // 2), "state-proj", "0", str(n))
        check(f"proj_vel_{n}", 0, str(3 * n), "state-proj", "1", str(n))
        check(f"proj_clock_{n}", 0, str(n * (n - 1) * (n - 2) // 6), "state-proj", "3", str(n))
        check(f"proj_acc_{n}", 0, str(s2), "state-proj", "4", str(n))

    passed = sum(1 for c in cases if c[1])
    total = len(cases)
    if passed != total:
        for name, ok, rc, erc, out, eout in cases:
            if not ok:
                print(f"FAIL {name}: rc={rc} (exp {erc}) out={out!r} (exp {eout!r})")
        sys.exit(1)
    print(f"PARITY_PASS {passed}/{total}")


if __name__ == "__main__":
    main()
