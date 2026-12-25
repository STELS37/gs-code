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
        ("p151_native_formula_checker_greenchat", "gs_p151_native_formula_checker_greenchat", "SELFTEST_OK=4\n", [
            (["check_contract", "4", "0", "0"], "status=verified checkedContracts=4 sourceModified=false\n"),
            (["check_contract", "4", "0", "1"], "status=rejected sourceModified=false\n"),
            (["branch_count", "8"], "nativeArithmeticBranches=ok\n"),
        ], [
            (["check_contract", "3", "0", "0"], 3),
            (["check_contract", "4", "1", "0"], 3),
            (["branch_count", "0"], 3),
        ]),
        ("p152_native_greenchat_wallet_settlement", "gs_p152_native_greenchat_wallet_settlement", "SELFTEST_OK=7\n", [
            (["settle", "1000", "200", "150"], "status=proven solverInitialized=false\n"),
            (["settle", "0", "50", "50"], "status=proven solverInitialized=false\n"),
            (["elf_budget", "7", "2048"], "verified=true elfs=7 budget=ok\n"),
        ], [
            (["settle", "1000", "100", "150"], 3),
            (["elf_budget", "6", "2048"], 3),
            (["elf_budget", "7", "4096"], 3),
        ]),
        ("p153_native_timezone_evidence", "gs_p153_native_timezone_evidence", "SELFTEST_OK=3\n", [
            (["emit_evidence", "12", "1"], "evidence=emitted receipt=true\n"),
            (["emit_evidence", "1", "1"], "evidence=emitted receipt=true\n"),
        ], [
            (["emit_evidence", "0", "1"], 3),
            (["emit_evidence", "12", "0"], 3),
            (["badcmd"], 2),
        ]),
        ("p154_native_timezone_proof", "gs_p154_native_timezone_proof", "SELFTEST_OK=3\n", [
            (["check_ws_len", "64", "64"], "status=proven proofMethod=collection-construction\n"),
            (["check_ws_len", "0", "0"], "status=proven proofMethod=collection-construction\n"),
            (["cert_status", "unknown"], "status=unknown certificate=absent\n"),
            (["cert_status", "proven"], "status=proven certificate=present\n"),
        ], [
            (["check_ws_len", "64", "65"], 3),
            (["cert_status", "bogus"], 3),
            (["badcmd"], 2),
        ]),
        ("p155_test_coverage", "gs_p155_test_coverage", "SELFTEST_OK=4\n", [
            (["bind_decl", "1", "1", "backend/ledger.py", "2"], "target=balance\n"),
            (["bind_decl", "1", "1", "frontend/view.ts", "5"], "target=renderBalance\n"),
        ], [
            (["bind_decl", "0", "1", "backend/ledger.py", "2"], 3),
            (["bind_decl", "1", "0", "backend/ledger.py", "2"], 3),
            (["bind_decl", "1", "1", "backend/ledger.py", "999"], 3),
        ]),
        ("p156_zero_dep_ts_migration_smoke", "gs_p156_zero_dep_ts_migration_smoke", "SELFTEST_OK=4\n", [
            (["remaining", "100", "40"], "remaining=60\n"),
            (["remaining", "40", "100"], "remaining=0\n"),
            (["threshold_bump", "123456789"], "value=123456790\n"),
            (["threshold_bump", "42"], "value=42\n"),
            (["inline_total", "total"], "status=proven\n"),
        ], [
            (["inline_total", "partial"], 3),
            (["remaining", "-1", "10"], 3),
            (["badcmd"], 2),
        ]),
        ("p157_native_bootstrap_module_admission", "gs_p157_native_bootstrap_module_admission", "SELFTEST_OK=4\n", [
            (["check_target", "0", "generated/native-types.mjs"], "status=unchanged owner_rev=0\n"),
            (["check_target", "1", "generated/native-layout.mjs"], "status=unchanged owner_rev=1\n"),
            (["check_target", "1", "generated/native_layout.py"], "status=unchanged owner_rev=1\n"),
        ], [
            (["check_target", "0", "generated/native-layout.mjs"], 3),
            (["check_target", "2", "generated/native-layout.mjs"], 3),
            (["check_target", "1", "generated/missing.mjs"], 3),
        ]),
        ("p158_graph", "gs_p158_graph", "SELFTEST_OK=5\n", [
            (["impact", "ledger.ts", "0", "0"], "scope=affected files=ledger.ts,transfer.ts,view.ts\n"),
            (["impact", "transfer.ts", "0", "0"], "scope=affected files=transfer.ts,view.ts\n"),
            (["impact", "deleted.ts", "0", "0"], "scope=full-project reason=unknown_file files=ledger.ts,transfer.ts,view.ts\n"),
            (["impact", "a.ts", "1", "0"], "scope=full-project reason=dispatch files=a.ts,b.ts\n"),
            (["impact", "a.ts", "0", "1"], "scope=full-project reason=compiler_errors files=a.ts\n"),
        ], [
            (["impact", "unknown.ts", "0", "0"], 3),
            (["impact", "ledger.ts", "2", "0"], 3),
            (["badcmd"], 2),
        ]),
        ("p159_native_difference", "gs_p159_native_difference", "SELFTEST_OK=96\n", [
            (["cycle3", "1", "1", "0"], "status=sat\n"),
            (["cycle3", "0", "0", "-1"], "status=unsat certificate=verified\n"),
            (["is_diff_row", "1,-1"], "fragment=difference\n"),
        ], [
            (["is_diff_row", "2,1"], 3),
            (["cycle3", "x", "0", "0"], 3),
            (["badcmd"], 2),
        ]),
        ("p160_native_integer_linux", "gs_p160_native_integer_linux", "SELFTEST_OK=5\n", [
            (["mul", "-7", "3"], "result=-21 libc=false\n"),
            (["mul", "123", "456"], "result=56088 libc=false\n"),
            (["check_arena_hdr", "16", "16"], "status=reproduced libc=false\n"),
        ], [
            (["check_arena_hdr", "16", "17"], 3),
            (["check_arena_hdr", "0", "0"], 3),
            (["badcmd"], 2),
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

    gate_elf = os.path.join(ROOT, "gate", "gs_core_tests_p151_160_gate.elf")
    gate_c = os.path.join(ROOT, "gate", "gs_core_tests_p151_160_gate.c")
    check_ok(gate_elf, ["--selftest"], "GATE_SELFTEST_OK=10/10\n")
    check_ok(gate_elf, ["verify-count", "10", "24"], "GATE_PASS suites=10 sha_entries=24\n")
    check_neg(gate_elf, ["verify-count", "9", "24"], 3)
    check_neg(gate_elf, ["verify-count", "10", "23"], 3)
    check_neg(gate_elf, ["badcmd"], 2)
    sha_lines.append(f"{sha256_file(gate_elf)}  gate/gs_core_tests_p151_160_gate.elf")
    sha_lines.append(f"{sha256_file(gate_c)}  gate/gs_core_tests_p151_160_gate.c")
    sha_lines.append(f"{sha256_file(os.path.join(ROOT, 'build_all.sh'))}  build_all.sh")
    sha_lines.append(f"{sha256_file(os.path.join(ROOT, 'verify_all.py'))}  verify_all.py")

    with open(os.path.join(ROOT, "SHA256SUMS"), "w", encoding="utf-8") as f:
        f.write("\n".join(sha_lines) + "\n")

    print(f"ALL_PASS suites=10/10 parity={total_parity} neg={total_neg} gate_verify=5/5 sha_entries={len(sha_lines)}")

if __name__ == "__main__":
    main()
