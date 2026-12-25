#!/usr/bin/env python3
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_machine_core_harness.elf")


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


def check(name, args, exp_rc, exp_out):
    rc, out = run(args)
    if rc != exp_rc or out != exp_out:
        print(f"FAIL {name}: rc={rc} (exp {exp_rc}) out={out!r} (exp {exp_out!r})")
        return False
    return True


def main():
    cases = [
        ("selftest", ["--selftest"], 0, "SELFTEST_PASS native_machine=8/8"),
        # 1. Machine-word algebra
        ("add_u8_wrap", ["word_alu", "8", "add", "250", "10"], 0, "PASS val=4"),
        ("sub_u8_wrap", ["word_alu", "8", "sub", "3", "5"], 0, "PASS val=254"),
        ("mul_u32_wrap", ["word_alu", "32", "mul", "65536", "65536"], 0, "PASS val=0"),
        ("neg_u8", ["word_alu", "8", "neg", "1", "0"], 0, "PASS val=255"),
        ("not_u8", ["word_alu", "8", "not", "170", "0"], 0, "PASS val=85"),
        ("and_u8", ["word_alu", "8", "and", "240", "170"], 0, "PASS val=160"),
        ("or_u8", ["word_alu", "8", "or", "240", "15"], 0, "PASS val=255"),
        ("xor_u8", ["word_alu", "8", "xor", "255", "170"], 0, "PASS val=85"),
        ("shl_ovf", ["word_alu", "8", "shl", "1", "8"], 0, "PASS val=0"),
        ("lshr_u8", ["word_alu", "8", "lshr", "240", "4"], 0, "PASS val=15"),
        ("ashr_neg", ["word_alu", "8", "ashr", "240", "2"], 0, "PASS val=252"),
        ("ult_u8", ["word_alu", "8", "ult", "255", "1"], 0, "PASS val=0"),
        ("slt_s8", ["word_alu", "8", "slt", "255", "1"], 0, "PASS val=1"),
        ("sext_8_16", ["word_alu", "8", "sext", "255", "16"], 0, "PASS val=65535"),
        ("zext_8_16", ["word_alu", "8", "zext", "255", "16"], 0, "PASS val=255"),
        ("signed_8", ["word_alu", "8", "signed", "255", "0"], 0, "PASS val=-1"),
        ("sext_bad_shrink", ["word_alu", "8", "sext", "255", "4"], 2, "ERR=bad_extend"),
        ("bad_width", ["word_alu", "65", "add", "0", "0"], 2, "ERR=bad_width"),
        ("unknown_op", ["word_alu", "8", "foo", "0", "0"], 2, "ERR=unknown_op"),
        # 2. Argument admission
        ("admit_ok", ["admit_arg", "0", "1023", "512"], 0, "PASS status=admitted"),
        ("admit_fail", ["admit_arg", "0", "1023", "1024"], 2, "ERR=precondition"),
        # 3. Stack frame alignment
        ("spill_ok", ["spill_align", "16", "1"], 0, "PASS status=aligned bytes=16"),
        ("spill_unaligned", ["spill_align", "12", "1"], 2, "ERR=unaligned_frame"),
        # 4. Register pressure gate
        ("press_ok", ["pressure", "4", "6", "0"], 0, "PASS status=ok spilled=0"),
        ("press_spill", ["pressure", "9", "6", "1"], 0, "PASS status=ok spilled=3"),
        ("press_reject", ["pressure", "9", "6", "0"], 2, "ERR=register_pressure"),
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
