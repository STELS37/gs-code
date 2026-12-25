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
        ("p141_native_aes_gcm", "gs_p141_native_aes_gcm", "SELFTEST_OK=256\n", [
            (["sbox", "00"], "63\n"),
            (["sbox", "01"], "7c\n"),
            (["sbox", "53"], "ed\n"),
            (["sbox", "ff"], "16\n"),
            (["open_auth", "1", "1"], "open=ok auth_before_ctr=true\n"),
        ], [
            (["sbox", "zz"], 3),
            (["open_auth", "0", "1"], 3),
            (["open_auth", "1", "0"], 3),
        ]),
        ("p142_native_affine", "gs_p142_native_affine", "SELFTEST_OK=6\n", [
            (["apply", "1", "0", "0", "1", "5", "7"], "det=1 x=6 y=8\n"),
            (["apply", "2", "0", "0", "3", "1", "2"], "det=6 x=3 y=5\n"),
            (["cache_inv", "1", "0"], "tessellation=invalidated\n"),
            (["cache_inv", "0", "1"], "tessellation=reused\n"),
        ], [
            (["apply", "2", "4", "1", "2", "0", "0"], 3),
            (["cache_inv", "2", "0"], 3),
            (["badcmd"], 2),
        ]),
        ("p143_native_affine_fold", "gs_p143_native_affine_fold", "SELFTEST_OK=5\n", [
            (["compose", "2", "5", "3", "7"], "a=6 b=22\n"),
            (["compose", "1", "0", "4", "9"], "a=4 b=9\n"),
            (["eligible", "1", "1"], "fold=true\n"),
            (["eligible", "0", "1"], "fold=false\n"),
            (["eligible", "1", "0"], "fold=false\n"),
        ], [
            (["compose", "x", "1", "2", "3"], 3),
            (["eligible", "2", "1"], 3),
            (["badcmd"], 2),
        ]),
        ("p144_native_agent_memory", "gs_p144_native_agent_memory", "SELFTEST_OK=5\n", [
            (["resume", "0", "1"], "status=resumed merged=false\n"),
            (["resume", "0", "0"], "status=resumed merged=true task_preserved=true\n"),
            (["proof_mem", "shared"], "shared=true migrated=true\n"),
            (["proof_mem", "isolated"], "shared=false migrated=false\n"),
        ], [
            (["resume", "1", "0"], 3),
            (["proof_mem", "bogus"], 3),
            (["badcmd"], 2),
        ]),
        ("p145_native_application_demand", "gs_p145_native_application_demand", "SELFTEST_OK=4\n", [
            (["viewport", "0", "10"], "window=ok mount_absent=false\n"),
            (["viewport", "5", "5"], "window=ok mount_absent=false\n"),
            (["projection", "omit_wire"], "wire=omitted semantic_update=true\n"),
            (["projection", "full"], "wire=emitted semantic_update=true\n"),
        ], [
            (["viewport", "10", "5"], 3),
            (["viewport", "-1", "5"], 3),
            (["projection", "bogus"], 3),
        ]),
        ("p146_native_arithmetic_cost", "gs_p146_native_arithmetic_cost", "SELFTEST_OK=5\n", [
            (["mul_cost", "32", "64"], "cost=2048\n"),
            (["mul_cost", "8", "8"], "cost=64\n"),
            (["select_impl", "64", "time"], "impl=schoolbook\n"),
            (["select_impl", "512", "time"], "impl=karatsuba\n"),
            (["select_impl", "512", "mem"], "impl=schoolbook\n"),
        ], [
            (["mul_cost", "0", "64"], 3),
            (["select_impl", "64", "bogus"], 3),
            (["badcmd"], 2),
        ]),
        ("p147_native_arithmetic_economy", "gs_p147_native_arithmetic_economy", "SELFTEST_OK=5\n", [
            (["net_utility", "100", "30", "50"], "selected=true net=70\n"),
            (["net_utility", "20", "30", "50"], "selected=false net=-10\n"),
            (["net_utility", "100", "60", "50"], "selected=false reason=over_budget\n"),
        ], [
            (["net_utility", "100", "-1", "50"], 3),
            (["net_utility", "100", "10", "-5"], 3),
            (["badcmd"], 2),
        ]),
        ("p148_evolution_component", "gs_p148_evolution_component", "SELFTEST_OK=5\n", [
            (["admit_component", "1", "1", "0"], "admitted=true deps_linked=1\n"),
            (["admit_component", "1", "1", "1"], "admitted=true deps_linked=0\n"),
        ], [
            (["admit_component", "0", "1", "0"], 3),
            (["admit_component", "1", "0", "0"], 3),
            (["badcmd"], 2),
        ]),
        ("p149_evolution_generalize", "gs_p149_evolution_generalize", "SELFTEST_OK=5\n", [
            (["rank_apply", "1", "1", "1"], "selected=fragment_1\n"),
            (["rank_apply", "0", "1", "1"], "selected=fragment_2\n"),
            (["rank_apply", "0", "0", "1"], "selected=none\n"),
        ], [
            (["rank_apply", "1", "1", "0"], 3),
            (["rank_apply", "2", "1", "1"], 3),
            (["badcmd"], 2),
        ]),
        ("p150_evolution_knowledge_exchange", "gs_p150_evolution_knowledge_exchange", "SELFTEST_OK=4\n", [
            (["sync_knowledge", "1", "1", "1"], "status=synced program_records=0\n"),
            (["sync_knowledge", "1", "1", "0"], "status=tolerated_offline program_records=0\n"),
        ], [
            (["sync_knowledge", "0", "1", "1"], 3),
            (["sync_knowledge", "1", "0", "1"], 3),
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

    gate_elf = os.path.join(ROOT, "gate", "gs_core_tests_p141_150_gate.elf")
    gate_c = os.path.join(ROOT, "gate", "gs_core_tests_p141_150_gate.c")
    check_ok(gate_elf, ["--selftest"], "GATE_SELFTEST_OK=10/10\n")
    check_ok(gate_elf, ["verify-count", "10", "24"], "GATE_PASS suites=10 sha_entries=24\n")
    check_neg(gate_elf, ["verify-count", "9", "24"], 3)
    check_neg(gate_elf, ["verify-count", "10", "23"], 3)
    check_neg(gate_elf, ["badcmd"], 2)
    sha_lines.append(f"{sha256_file(gate_elf)}  gate/gs_core_tests_p141_150_gate.elf")
    sha_lines.append(f"{sha256_file(gate_c)}  gate/gs_core_tests_p141_150_gate.c")
    sha_lines.append(f"{sha256_file(os.path.join(ROOT, 'build_all.sh'))}  build_all.sh")
    sha_lines.append(f"{sha256_file(os.path.join(ROOT, 'verify_all.py'))}  verify_all.py")

    with open(os.path.join(ROOT, "SHA256SUMS"), "w", encoding="utf-8") as f:
        f.write("\n".join(sha_lines) + "\n")

    print(f"ALL_PASS suites=10/10 parity={total_parity} neg={total_neg} gate_verify=5/5 sha_entries={len(sha_lines)}")

if __name__ == "__main__":
    main()
