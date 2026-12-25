#!/usr/bin/env python3
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_context_core_harness.elf")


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
        ("selftest", ["--selftest"], 0, "SELFTEST_PASS native_context=8/8"),
        # 1. Semantic projection & dependency expansion
        ("proj_entry_d1_contracts", ["project", "0", "1", "1"], 0,
         "PASS transport=dag fnCount=2 entry=impl bridge=contracts leaf=none unexpanded=0"),
        ("proj_entry_contracts_only", ["project", "1", "0", "1"], 0,
         "PASS transport=dag fnCount=1 entry=contracts bridge=none leaf=none unexpanded=0"),
        ("proj_entry_d0_impl", ["project", "0", "0", "0"], 0,
         "PASS transport=dag fnCount=1 entry=impl bridge=none leaf=none unexpanded=1"),
        ("proj_entry_d1_impl", ["project", "0", "1", "0"], 0,
         "PASS transport=dag fnCount=2 entry=impl bridge=impl leaf=none unexpanded=1"),
        ("proj_entry_d4_impl", ["project", "0", "4", "0"], 0,
         "PASS transport=dag fnCount=3 entry=impl bridge=impl leaf=impl unexpanded=0"),
        ("proj_bad_mode", ["project", "2", "1", "0"], 2, "ERR=bad_args"),
        ("proj_bad_depth", ["project", "0", "9", "0"], 2, "ERR=bad_args"),
        # 2. Delta object reuse
        ("delta_partial", ["delta_objects", "3", "15"], 0,
         "PASS transport=objects emitted=2 reused=2"),
        ("delta_all_known", ["delta_objects", "15", "15"], 0,
         "PASS transport=objects emitted=0 reused=4"),
        ("delta_none_known", ["delta_objects", "0", "7"], 0,
         "PASS transport=objects emitted=3 reused=0"),
        ("delta_bad_mask", ["delta_objects", "70000", "7"], 2, "ERR=bad_args"),
        # 3. Shared exact expression root scan dedup
        ("shared_128_32", ["shared_scan", "128", "32"], 0,
         "PASS scansPerformed=1 scansReused=127 uniqueNodes=33"),
        ("shared_1_16", ["shared_scan", "1", "16"], 0,
         "PASS scansPerformed=1 scansReused=0 uniqueNodes=17"),
        ("shared_bad_count", ["shared_scan", "0", "16"], 2, "ERR=bad_args"),
        # 4. Canonical object fingerprint check
        ("verify_ok", ["verify_object", "0"], 0, "PASS status=ok"),
        ("verify_tampered", ["verify_object", "1"], 2, "ERR=fingerprint_mismatch"),
        ("verify_bad_arg", ["verify_object", "2"], 2, "ERR=bad_args"),
        # 5. Source view compactness & DAG explosion guard
        ("src_impl", ["source_view", "0", "4", "20"], 0,
         "PASS transport=source emittedObjects=0 includesUnrelated=0 includesImpl=1"),
        ("src_contracts", ["source_view", "1", "4", "20"], 0,
         "PASS transport=source emittedObjects=0 includesUnrelated=0 includesImpl=0"),
        ("src_guard_exceed", ["source_view", "0", "30", "20"], 2, "ERR=source_expansion_limit"),
        ("src_bad_limit", ["source_view", "0", "5", "0"], 2, "ERR=bad_args"),
        # CLI negative fail-closed checks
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
