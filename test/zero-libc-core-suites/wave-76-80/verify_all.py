#!/usr/bin/env python3
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))


def run(suite, *args):
    exe = os.path.join(ROOT, suite, f"{suite}_core_harness.elf")
    p = subprocess.run(
        [exe, *args],
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    return p.returncode, p.stdout.strip(), p.stderr.strip()


CASES = [
    # 1. fragment_directory
    ("fragment_directory", ("--selftest",), 0, "SELFTEST_PASS fragment_directory=8/8"),
    ("fragment_directory", ("page_stats", "48", "16", "1"), 0, "OK page_stats pages=3 reused=2 encoded=1 route_hits=32"),
    ("fragment_directory", ("page_stats", "48", "16", "3"), 0, "OK page_stats pages=3 reused=0 encoded=3 route_hits=0"),
    ("fragment_directory", ("page_stats", "48", "16", "4"), 1, "ERR=dirty_overflow"),
    ("fragment_directory", ("edit_reuse", "48", "1"), 0, "OK edit_reuse reused=47 encoded=1"),
    ("fragment_directory", ("verify_source", "100", "100"), 0, "OK verify_source status=verified"),
    ("fragment_directory", ("verify_source", "100", "101"), 1, "ERR=captured_source_mismatch"),
    ("fragment_directory", ("verify_page", "1", "1"), 0, "OK verify_page status=admitted"),
    ("fragment_directory", ("verify_page", "0", "1"), 1, "ERR=decompression_failed"),
    ("fragment_directory", ("verify_page", "1", "0"), 1, "ERR=fingerprint_mismatch"),
    # 2. native_machine_thumb
    ("native_machine_thumb", ("--selftest",), 0, "SELFTEST_PASS native_machine_thumb=8/8"),
    ("native_machine_thumb", ("admit_target", "armv7m-thumb", "4", "32"), 0, "OK admit_target target=armv7m-thumb word=32"),
    ("native_machine_thumb", ("admit_target", "armv7m-thumb", "5", "32"), 1, "ERR=unsupported_params"),
    ("native_machine_thumb", ("admit_target", "armv7m-thumb", "1", "64"), 1, "ERR=unsupported_word_width"),
    ("native_machine_thumb", ("admit_target", "x86_64-sysv", "6", "64"), 0, "OK admit_target target=x86_64-sysv word=64"),
    ("native_machine_thumb", ("admit_arg", "2147483647"), 0, "OK admit_arg valid=1"),
    ("native_machine_thumb", ("admit_arg", "2147483648"), 1, "ERR=not_32bit"),
    ("native_machine_thumb", ("mem_access", str(0x20000000), "4", "w"), 0, "OK mem_access region=ram volatile=0"),
    ("native_machine_thumb", ("mem_access", str(0x20000001), "4", "w"), 1, "ERR=bad_range_align"),
    ("native_machine_thumb", ("mem_access", str(0x20000000), "2", "x"), 1, "ERR=bad_access"),
    ("native_machine_thumb", ("mem_access", str(0x40004000), "4", "w"), 0, "OK mem_access region=uart0.data volatile=1"),
    ("native_machine_thumb", ("mem_access", str(0x40004004), "4", "w"), 1, "ERR=bad_register"),
    ("native_machine_thumb", ("mem_access", str(0x40004000), "1", "w"), 1, "ERR=bad_register"),
    ("native_machine_thumb", ("verify_fw", str(0x101), "0", "0"), 0, "OK verify_fw status=verified"),
    ("native_machine_thumb", ("verify_fw", str(0x102), "0", "0"), 1, "ERR=bad_reset_vector"),
    ("native_machine_thumb", ("verify_fw", str(0x101), "2", "0"), 1, "ERR=trailing_bytes"),
    ("native_machine_thumb", ("verify_fw", str(0x101), "0", "1"), 1, "ERR=test_exit_mismatch"),
    # 3. native_constructive_difference
    ("native_constructive_difference", ("--selftest",), 0, "SELFTEST_PASS native_constructive_difference=8/8"),
    ("native_constructive_difference", ("check_schedule", "10", "10", "15"), 0, "OK check_schedule proven=1"),
    ("native_constructive_difference", ("check_schedule", "10", "10", "14"), 1, "ERR=constraint_violated"),
    ("native_constructive_difference", ("check_bounded", "0", "2", "10"), 0, "OK check_bounded proven=1"),
    ("native_constructive_difference", ("check_bounded", "0", "6", "11"), 1, "ERR=constraint_violated"),
    ("native_constructive_difference", ("check_cycle", "5", "5", "-10"), 0, "OK check_cycle feasible=1 sum=0"),
    ("native_constructive_difference", ("check_cycle", "5", "4", "-10"), 1, "ERR=negative_cycle"),
    ("native_constructive_difference", ("norm_scaled", "3", "1"), 0, "OK norm_scaled lb=1"),
    ("native_constructive_difference", ("norm_scaled", "3", "9"), 0, "OK norm_scaled lb=3"),
    ("native_constructive_difference", ("norm_scaled", "3", "-1"), 0, "OK norm_scaled lb=0"),
    # 4. native_machine_region
    ("native_machine_region", ("--selftest",), 0, "SELFTEST_PASS native_machine_region=8/8"),
    ("native_machine_region", ("guard_layout", "ints", "2", "4096"), 0, "OK guard_layout bytes=16 extent=4096 mapped=12288 right_off=4080"),
    ("native_machine_region", ("guard_layout", "text", "0", "4096"), 0, "OK guard_layout bytes=0 extent=0 mapped=8192 right_off=0"),
    ("native_machine_region", ("guard_layout", "ints", "1000001", "4096"), 1, "ERR=count_overflow"),
    ("native_machine_region", ("abi_lanes", "III"), 0, "OK abi_lanes lanes=6"),
    ("native_machine_region", ("abi_lanes", "ITib"), 0, "OK abi_lanes lanes=6"),
    ("native_machine_region", ("abi_lanes", "IIIi"), 1, "ERR=lane_overflow"),
    ("native_machine_region", ("abi_lanes", "Z"), 1, "ERR=invalid_sig"),
    # 5. native_language_prefix
    ("native_language_prefix", ("--selftest",), 0, "SELFTEST_PASS native_language_prefix=8/8"),
    ("native_language_prefix", ("prefix_match", "12", "9", "0"), 0, "OK prefix_match matched=9 reused=9 computed=3 exact_hit=0"),
    ("native_language_prefix", ("prefix_match", "9", "6", "0"), 0, "OK prefix_match matched=6 reused=6 computed=3 exact_hit=0"),
    ("native_language_prefix", ("prefix_match", "5", "5", "0"), 0, "OK prefix_match matched=5 reused=4 computed=1 exact_hit=0"),
    ("native_language_prefix", ("prefix_match", "9", "9", "1"), 0, "OK prefix_match matched=9 reused=9 computed=0 exact_hit=1"),
    ("native_language_prefix", ("validate_req", "63", "64", "1"), 0, "OK validate_req valid=1"),
    ("native_language_prefix", ("validate_req", "64", "64", "1"), 1, "ERR=invalid_token_id"),
    ("native_language_prefix", ("validate_req", "1", "64", "0"), 1, "ERR=incompatible_model"),
    ("native_language_prefix", ("lru_admit", "3", "2", "1024"), 0, "OK lru_admit entries=2 evictions=1 disabled=0"),
    ("native_language_prefix", ("lru_admit", "3", "2", "0"), 0, "OK lru_admit entries=0 evictions=0 disabled=1"),
]


def main():
    passed = 0
    for idx, (suite, args, exp_rc, exp_out) in enumerate(CASES, 1):
        rc, out, err = run(suite, *args)
        if rc != exp_rc or out != exp_out:
            print(f"FAIL [{idx}] {suite} {args} got rc={rc} out={out!r} err={err!r} expected rc={exp_rc} out={exp_out!r}")
            sys.exit(1)
        passed += 1
    print(f"WAVE_76_80_PARITY_PASS {passed}/{len(CASES)} (5/5 suites)")


if __name__ == "__main__":
    main()
