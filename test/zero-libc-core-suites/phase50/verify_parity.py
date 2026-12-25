#!/usr/bin/env python3
"""Differential parity + negative fail-closed suite for Phase 50:
test/native-machine-linux.test.mjs -> native_machine_linux_core_harness.elf
"""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_machine_linux_core_harness.elf")


def run_elf(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)


def main():
    cases = []

    def check(name, expected_rc, expected_out, *args):
        r = run_elf(*args)
        actual_out = r.stdout.strip()
        ok = (r.returncode == expected_rc) and (actual_out == expected_out)
        cases.append((name, ok, r.returncode, expected_rc, actual_out, expected_out))

    # ELF verifier (1 valid + 5 negative fail-closed rejections)
    check("elf_ok", 0, "OK", "verify-elf", "0x464c457f", "0x401000", "0x401000", "5", "6", "1", "1", "1")
    check("elf_bad_magic", 1, "ERR 1", "verify-elf", "0x464c457e", "0x401000", "0x401000", "5", "6", "0", "0", "0")
    check("elf_bad_entry", 1, "ERR 2", "verify-elf", "0x464c457f", "0x401001", "0x401000", "5", "6", "0", "0", "0")
    check("elf_wx_seg", 1, "ERR 3", "verify-elf", "0x464c457f", "0x401000", "0x401000", "7", "6", "0", "0", "0")
    check("elf_exec_stack", 1, "ERR 4", "verify-elf", "0x464c457f", "0x401000", "0x401000", "5", "7", "0", "0", "0")
    check("elf_no_iso", 1, "ERR 5", "verify-elf", "0x464c457f", "0x401000", "0x401000", "5", "6", "1", "0", "0")

    # Seccomp allowlist (positive + negative kernel enforcement fixtures)
    check("sec_read_ok", 0, "ALLOW", "seccomp", "0", "0", "1")
    check("sec_read_const_kill", 1, "KILL", "seccomp", "0", "0", "0")
    check("sec_read_fd1_kill", 1, "KILL", "seccomp", "0", "1", "1")
    check("sec_write_ok", 0, "ALLOW", "seccomp", "1", "1", "0")
    check("sec_write_fd2_kill", 1, "KILL", "seccomp", "1", "2", "1")
    check("sec_exit_ok", 0, "ALLOW", "seccomp", "60", "0", "0")
    check("sec_getpid_kill", 1, "KILL", "seccomp", "39", "0", "1")
    check("sec_x32_kill", 1, "KILL", "seccomp", "0x40000000", "0", "1")

    # Non-box admission & exit codes (0=OK, 2=short, 3=contract fail)
    for x, y in [(1, 2), (-100, 100), (100, 100), (4, 3), (-101, -100)]:
        if -100 <= x <= 100 and -100 <= y <= 100 and x < y:
            check(f"nonbox_{x}_{y}", 0, str(x - y), "nonbox", "16", str(x), str(y))
        else:
            check(f"nonbox_{x}_{y}", 3, "", "nonbox", "16", str(x), str(y))
    check("nonbox_short", 2, "", "nonbox", "15", "1", "2")

    # Weighted sum n=0..6 + short + out-of-range
    check("w_0", 0, "42", "weighted", "0", "0")
    for n in range(1, 7):
        vals = [i - 3 for i in range(n)]
        exp = sum(v * (i + 1) for i, v in enumerate(vals))
        check(f"w_{n}", 0, str(exp), "weighted", str(n * 8), str(n), *[str(v) for v in vals])
    check("w_short", 2, "", "weighted", "23", "3", "0", "0", "0")
    check("w_oob", 3, "", "weighted", "24", "3", "101", "0", "0")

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
