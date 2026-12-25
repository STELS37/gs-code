#!/usr/bin/env python3
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(HERE, "evolution_chain_core_harness.elf")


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
        ("selftest", ["--selftest"], 0, "SELFTEST_PASS evolution_chain=8/8"),
        # 1. Typed structural factorization
        ("match_ok", ["match_transition", "0"], 0, "PASS match=1 depth=3"),
        ("match_hole_mismatch", ["match_transition", "1"], 2, "ERR=hole_mismatch"),
        ("match_param_mismatch", ["match_transition", "2"], 2, "ERR=param_mismatch"),
        ("match_bad_mode", ["match_transition", "9"], 2, "ERR=bad_args"),
        # 2. Compact shared-graph factorization budgets
        ("factor_full_40", ["factor_budget", "40", "40", "1000"], 0,
         "PASS matched=1 length=40 nodes=41"),
        ("factor_max_iters", ["factor_budget", "40", "39", "1000"], 0,
         "PASS matched=0 reason=max_iterations nodes=41"),
        ("factor_work_budget", ["factor_budget", "40", "40", "10"], 0,
         "PASS matched=0 reason=work_budget nodes=41"),
        ("factor_bad_depth", ["factor_budget", "0", "10", "10"], 2, "ERR=bad_args"),
        # 3. Integer-affine composition
        ("affine_4x9", ["affine_compose", "2", "3", "2", "3"], 0,
         "PASS method=integer-affine a=4 b=9"),
        ("affine_2x6", ["affine_compose", "1", "3", "2", "0"], 0,
         "PASS method=integer-affine a=2 b=6"),
        ("affine_neg", ["affine_compose", "3", "-2", "-1", "5"], 0,
         "PASS method=integer-affine a=-3 b=7"),
        # 4. Recipe evaluation
        ("eval_f_10", ["recipe_eval", "1", "3", "2", "0", "20"], 0, "PASS val=46"),
        ("eval_g_10", ["recipe_eval", "1", "3", "2", "0", "101"], 0, "PASS val=208"),
        ("eval_4x9_5", ["recipe_eval", "2", "3", "2", "3", "5"], 0, "PASS val=29"),
        # 5. Recipe dedup
        ("dedup_2x6", ["recipe_dedup", "1", "3", "2", "0"], 0,
         "PASS recipesDerived=1 chains=2 method=integer-affine a=2 b=6"),
        ("dedup_4x9", ["recipe_dedup", "2", "3", "2", "3"], 0,
         "PASS recipesDerived=1 chains=2 method=integer-affine a=4 b=9"),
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
