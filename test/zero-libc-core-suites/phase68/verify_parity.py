#!/usr/bin/env python3
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_record_buffer_core_harness.elf")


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
        ("selftest", ["--selftest"], 0, "SELFTEST_PASS native_record_buffer=8/8"),
        # 1. Old-version operand update
        ("update_9_5", ["update", "9", "5"], 0, "PASS w0=5 w1=9"),
        ("update_0_42", ["update", "0", "42"], 0, "PASS w0=42 w1=0"),
        # 2. Counted recurrence & settle
        ("loop_5_4", ["loop", "5", "4"], 0, "PASS w0=15"),
        ("loop_0_10", ["loop", "0", "10"], 0, "PASS w0=55"),
        ("settle_0_100", ["settle", "0", "100"], 0, "PASS w0=7"),
        ("settle_10_5", ["settle", "10", "5"], 0, "PASS w0=10"),
        ("loop_bad_n", ["loop", "0", "-1"], 2, "ERR=bad_args"),
        # 3. u8 write bounds
        ("write_oob_noop", ["write_u8", "4", "-1", "256"], 0, "PASS status=ok"),
        ("write_inb_255", ["write_u8", "4", "2", "255"], 0, "PASS status=ok"),
        ("write_inb_256", ["write_u8", "4", "2", "256"], 2, "ERR=range_overflow"),
        ("write_inb_neg", ["write_u8", "4", "0", "-1"], 2, "ERR=range_overflow"),
        # 4. Relocated logical span guard
        ("span_ok_32", ["span_guard", "4", "32", "65536"], 0, "PASS status=ok"),
        ("span_ok_64", ["span_guard", "4", "64", "65536"], 0, "PASS status=ok"),
        ("span_tail_oob", ["span_guard", "4", "65532", "65536"], 2, "ERR=span_oob"),
        ("span_wrap", ["span_guard", "4", "4294967292", "65536"], 2, "ERR=span_oob"),
        ("span_neg", ["span_guard", "4", "-1", "65536"], 2, "ERR=span_oob"),
        ("span_unaligned", ["span_guard", "4", "33", "65536"], 2, "ERR=span_oob"),
        # 5. Multi-region alias guard
        ("alias_disjoint", ["alias_guard", "4", "0", "2", "32", "3", "64"], 0, "PASS status=disjoint"),
        ("alias_hit_t", ["alias_guard", "4", "0", "2", "4", "3", "64"], 2, "ERR=writable_alias"),
        ("alias_hit_u", ["alias_guard", "4", "0", "2", "32", "3", "12"], 2, "ERR=writable_alias"),
        # 6. Multi-region mix & read
        ("mix_n4", ["multi_mix", "4", "0", "2", "32", "3", "64", "4"], 0, "PASS s=6,15,-6,4"),
        ("mix_n2", ["multi_mix", "4", "0", "2", "32", "3", "64", "2"], 0, "PASS s=6,15,3,4"),
        ("mix_alias_reject", ["multi_mix", "4", "0", "2", "4", "3", "64", "4"], 2, "ERR=writable_alias"),
        ("read_i3", ["multi_read", "3"], 0, "PASS val=206"),
        ("read_i0", ["multi_read", "0"], 0, "PASS val=13"),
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
