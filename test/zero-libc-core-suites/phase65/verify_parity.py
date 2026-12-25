#!/usr/bin/env python3
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "native_incremental_core_harness.elf")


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
        ("selftest", ["--selftest"], 0, "SELFTEST_PASS native_incremental=8/8"),
        # 1. Immutable subtree & function reuse
        ("reuse_valid", ["reuse_edit", "0"], 0,
         "PASS functionsValidated=1 functionsReused=1 expressionsValidated=3 expressionSubtreesReused=4"),
        ("reuse_tamper_type", ["reuse_edit", "1"], 2, "ERR=type_annotation"),
        ("reuse_bad_arg", ["reuse_edit", "9"], 2, "ERR=bad_args"),
        # 2. Binding/signature/call-graph invalidation
        ("inv_valid", ["invalidate", "0"], 0, "PASS mode=valid status=ok"),
        ("inv_arg_types", ["invalidate", "1"], 2, "ERR=argument_types"),
        ("inv_unknown_fn", ["invalidate", "2"], 2, "ERR=unknown_function"),
        ("inv_recursive", ["invalidate", "3"], 2, "ERR=recursive"),
        ("inv_bad_mode", ["invalidate", "7"], 2, "ERR=bad_args"),
        # 3. Cached subtree depth limit check
        ("depth_ok_0", ["depth_check", "0", "64"], 0, "PASS depth=0 limit=64"),
        ("depth_ok_64", ["depth_check", "64", "64"], 0, "PASS depth=64 limit=64"),
        ("depth_exceed_130", ["depth_check", "130", "128"], 2, "ERR=nesting_exceeds"),
        ("depth_exceed_65", ["depth_check", "65", "64"], 2, "ERR=nesting_exceeds"),
        ("depth_bad_neg", ["depth_check", "-1", "64"], 2, "ERR=bad_args"),
        # 4. Physical DAG sharing & non-mutating branch edit
        ("dag_x3_lit2", ["dag_share", "3", "2"], 0,
         "PASS uniqueNodes=4 occurrences=14 revF=20 g=16 origF=16"),
        ("dag_x3_lit1", ["dag_share", "3", "1"], 0,
         "PASS uniqueNodes=4 occurrences=14 revF=16 g=16 origF=16"),
        ("dag_x0_lit5", ["dag_share", "0", "5"], 0,
         "PASS uniqueNodes=4 occurrences=14 revF=5 g=1 origF=1"),
        ("dag_x4_lit3", ["dag_share", "4", "3"], 0,
         "PASS uniqueNodes=4 occurrences=14 revF=35 g=25 origF=25"),
        ("dag_neg_x", ["dag_share", "-3", "2"], 0,
         "PASS uniqueNodes=4 occurrences=14 revF=2 g=4 origF=4"),
        # 5. 4096-function graph index incremental update
        ("idx_4096_d25", ["graph_index", "4096", "25", "2048", "2"], 0,
         "PASS functionsValidated=1 functionsReused=4095 indexNodesRehashed=3 indexNodesReused=130 serializedFunctions=1 inserted=31 editedVal=67108863 neighborVal=67108864"),
        ("idx_4096_d25_x1", ["graph_index", "4096", "25", "0", "1"], 0,
         "PASS functionsValidated=1 functionsReused=4095 indexNodesRehashed=3 indexNodesReused=130 serializedFunctions=1 inserted=31 editedVal=33554431 neighborVal=33554432"),
        ("idx_1024_d10_x3", ["graph_index", "1024", "10", "512", "3"], 0,
         "PASS functionsValidated=1 functionsReused=1023 indexNodesRehashed=3 indexNodesReused=31 serializedFunctions=1 inserted=16 editedVal=3071 neighborVal=3072"),
        ("idx_bad_oob", ["graph_index", "4096", "25", "4096", "2"], 2, "ERR=bad_args"),
        ("idx_bad_depth", ["graph_index", "4096", "41", "0", "2"], 2, "ERR=bad_args"),
        # CLI negative fail-closed checks
        ("missing_cmd", [], 2, "ERR=missing_cmd"),
        ("unknown_cmd", ["nope"], 2, "ERR=unknown_cmd"),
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
