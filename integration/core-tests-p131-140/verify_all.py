#!/usr/bin/env python3
import hashlib
import os
import subprocess

ROOT = os.path.dirname(os.path.abspath(__file__))

def run(elf, args):
    return subprocess.run(
        [elf] + args,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=5,
    )

def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()

def check_ok(elf, args, expected_stdout):
    r = run(elf, args)
    out = r.stdout.decode("utf-8")
    assert r.returncode == 0, f"{elf} {args} rc={r.returncode} err={r.stderr.decode()}"
    assert out == expected_stdout, f"{elf} {args} got={out!r} exp={expected_stdout!r}"

def check_neg(elf, args, expected_rc):
    r = run(elf, args)
    assert r.returncode == expected_rc, f"NEG {elf} {args} got rc={r.returncode} exp={expected_rc}"

def main():
    suites = [
        ("p131_evolution_composition", "gs_p131_evolution_composition", "SELFTEST_OK=4\n", [
            (["converge", "ring_mul_add", "param_scale"], "converged=true\n"),
            (["converge", "closed_clamp", "param_scale"], "converged=true\n"),
            (["compose", "ring_mul_add", "param_scale", "false"], None),
        ], [
            (["compose", "ring_mul_add", "param_scale", "true"], 3),
            (["compose", "unknown", "param_scale", "false"], 3),
            (["badcmd"], 2),
        ]),
        ("p132_evolution_quality", "gs_p132_evolution_quality", "SELFTEST_OK=5\n", [
            (["classify", "1", "0", "0"], "reopen=true dependent_propagated=true math_proof=unchanged\n"),
            (["classify", "0", "1", "0"], "status=stale_proof\n"),
            (["classify", "0", "0", "1"], "status=independent_goal\n"),
            (["classify", "0", "0", "0"], "status=consistent\n"),
            (["metric_cmp", "42", "42"], "match=true\n"),
            (["metric_cmp", "42", "43"], "match=false\n"),
        ], [
            (["classify", "2", "0", "0"], 3),
            (["metric_cmp", "abc", "42"], 3),
            (["badcmd"], 2),
        ]),
        ("p133_evolution_retention", "gs_p133_evolution_retention", "SELFTEST_OK=5\n", [
            (["cas_access", "live", "1", "0"], "ok=true slot=preserved\n"),
            (["cas_access", "live", "0", "0"], "ok=true hit=true\n"),
            (["cas_access", "obsolete", "0", "0"], "ok=false erased=true\n"),
            (["cas_access", "obsolete", "0", "1"], "ok=false reason=live_dependency\n"),
            (["cas_access", "recalled", "0", "0"], "ok=false peer_coverage=invalidated\n"),
            (["recover", "pre_checkpoint"], "recovered=true finish_retirement=true\n"),
            (["recover", "clean"], "recovered=false finish_retirement=false\n"),
        ], [
            (["cas_access", "obsolete", "1", "0"], 3),
            (["cas_access", "retired", "1", "0"], 3),
            (["recover", "bogus"], 3),
        ]),
        ("p134_evolution_friction", "gs_p134_evolution_friction", "SELFTEST_OK=5\n", [
            (["classify_defect", "unknown_obligation"], "capture=true kind=research_defect\n"),
            (["classify_defect", "ordinary_error"], "capture=false kind=user_error\n"),
            (["classify_defect", "unreachable_domain"], "capture=false kind=unreachable\n"),
            (["classify_defect", "observer_write_fail"], "advisory=true proof_unchanged=true rev_unchanged=true\n"),
            (["coalesce", "sig_1", "5"], "first=sig_1 distinct=1 repeats=5\n"),
        ], [
            (["classify_defect", "bogus"], 3),
            (["coalesce", "sig_1", "0"], 3),
            (["badcmd"], 2),
        ]),
        ("p135_evolution_exchange", "gs_p135_evolution_exchange", "SELFTEST_OK=5\n", [
            (["admit_record", "1", "1", "1"], "admitted=true trusted=true\n"),
            (["retry_pull", "5", "2"], "remaining=3 retained=2\n"),
            (["retry_pull", "4", "4"], "remaining=0 retained=4\n"),
        ], [
            (["admit_record", "0", "1", "1"], 3),
            (["admit_record", "1", "0", "1"], 3),
            (["admit_record", "1", "1", "0"], 3),
        ]),
        ("p136_evolution_reuse", "gs_p136_evolution_reuse", "SELFTEST_OK=5\n", [
            (["admit_patch", "1", "1", "1", "1"], "admit=true reverified=true\n"),
            (["admit_patch", "0", "1", "1", "1"], "admit=false reason=negative_evidence\n"),
            (["admit_patch", "1", "0", "1", "1"], "admit=false reason=goal_mismatch\n"),
            (["admit_patch", "1", "1", "0", "1"], "admit=false reason=contract_changed\n"),
            (["admit_patch", "1", "1", "1", "0"], "admit=false reason=callee_invalidated\n"),
            (["foreign_caller", "local"], "authorized=false reason=foreign_proof\n"),
            (["foreign_caller", "reproved"], "authorized=true\n"),
        ], [
            (["admit_patch", "2", "1", "1", "1"], 3),
            (["foreign_caller", "bogus"], 3),
            (["badcmd"], 2),
        ]),
        ("p137_evolution_algorithm", "gs_p137_evolution_algorithm", "SELFTEST_OK=5\n", [
            (["pos_id", "2", "add,mul"], None),
            (["check_apply", "1", "1", "1"], "apply=ok helpers_required=0\n"),
        ], [
            (["check_apply", "0", "1", "1"], 3),
            (["check_apply", "1", "0", "1"], 3),
            (["check_apply", "1", "1", "0"], 3),
        ]),
        ("p138_fragment_snapshot", "gs_p138_fragment_snapshot", "SELFTEST_OK=5\n", [
            (["admit_fragment", "1", "1", "1"], "admit=retained old_blocks_read=false\n"),
            (["admit_fragment", "1", "1", "0"], "admit=invalidate_domain old_blocks_read=false\n"),
            (["refresh", "deferred"], "materialized=false review_exact=true\n"),
            (["refresh", "eager"], "materialized=true review_exact=true\n"),
        ], [
            (["admit_fragment", "0", "1", "1"], 3),
            (["admit_fragment", "1", "0", "1"], 3),
            (["refresh", "bogus"], 3),
        ]),
        ("p139_migration_records_and_inference", "gs_p139_migration_records_and_inference", "SELFTEST_OK=4\n", [
            (["nested_order", "500", "ORD1", "true"], "VIP:ORD1\n"),
            (["nested_order", "100", "ORD2", "false"], "STD:ORD2\n"),
            (["infer_sig", "unannotated_int_add"], "status=verified-elf inferred=true\n"),
            (["infer_sig", "ambiguous_union"], "status=rejected reason=ambiguous_signature\n"),
            (["barrels"], "mjs=bridges/index.mjs py=bridges/gs_migrated.py status=ok\n"),
        ], [
            (["nested_order", "-1", "ORD1", "true"], 3),
            (["infer_sig", "bogus"], 3),
            (["badcmd"], 2),
        ]),
        ("p140_migration_safeint_and_pure_gs", "gs_p140_migration_safeint_and_pure_gs", "SELFTEST_OK=5\n", [
            (["safe_clamp", "50", "0", "100"], "50\n"),
            (["safe_clamp", "-5", "0", "100"], "0\n"),
            (["safe_clamp", "200", "0", "100"], "100\n"),
            (["nullish", "null"], "10\n"),
            (["nullish", "undefined"], "10\n"),
            (["nullish", "77"], "77\n"),
            (["bool_truth", "0"], "false\n"),
            (["bool_truth", "42"], "true\n"),
        ], [
            (["safe_clamp", "3.14", "0", "100"], 3),
            (["safe_clamp", "50", "100", "0"], 3),
            (["nullish", "1.5"], 3),
        ]),
    ]

    total_parity = 0
    total_neg = 0
    sha_lines = []
    for sub, name, selftest_exp, cases, negs in suites:
        elf = os.path.join(ROOT, sub, f"{name}.elf")
        cfile = os.path.join(ROOT, sub, f"{name}.c")
        check_ok(elf, ["--selftest"], selftest_exp)
        for args, exp in cases:
            if exp is None:
                r = run(elf, args)
                assert r.returncode == 0 and len(r.stdout) > 0, f"{elf} {args} failed"
            else:
                check_ok(elf, args, exp)
            total_parity += 1
        for args, rc in negs:
            check_neg(elf, args, rc)
            total_neg += 1
        h_elf = sha256_file(elf)
        h_c = sha256_file(cfile)
        sha_lines.append(f"{h_elf}  {sub}/{name}.elf")
        sha_lines.append(f"{h_c}  {sub}/{name}.c")
        print(f"PASS {sub} parity={len(cases)} neg={len(negs)} sha8={h_elf[:8]}")

    gate_elf = os.path.join(ROOT, "gate", "gs_core_tests_p131_140_gate.elf")
    gate_c = os.path.join(ROOT, "gate", "gs_core_tests_p131_140_gate.c")
    check_ok(gate_elf, ["--selftest"], "GATE_SELFTEST_OK=10/10\n")
    check_ok(gate_elf, ["verify-count", "10", "24"], "GATE_PASS suites=10 sha_entries=24\n")
    check_neg(gate_elf, ["verify-count", "9", "24"], 3)
    check_neg(gate_elf, ["verify-count", "10", "23"], 3)
    check_neg(gate_elf, ["badcmd"], 2)
    sha_lines.append(f"{sha256_file(gate_elf)}  gate/gs_core_tests_p131_140_gate.elf")
    sha_lines.append(f"{sha256_file(gate_c)}  gate/gs_core_tests_p131_140_gate.c")
    sha_lines.append(f"{sha256_file(os.path.join(ROOT, 'build_all.sh'))}  build_all.sh")
    sha_lines.append(f"{sha256_file(os.path.join(ROOT, 'verify_all.py'))}  verify_all.py")

    with open(os.path.join(ROOT, "SHA256SUMS"), "w", encoding="utf-8") as f:
        f.write("\n".join(sha_lines) + "\n")

    print(f"ALL_PASS suites=10/10 parity={total_parity} neg={total_neg} gate_verify=5/5 sha_entries={len(sha_lines)}")

if __name__ == "__main__":
    main()
