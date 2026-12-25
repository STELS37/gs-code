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
        ("p161_native_module_admission_mcp", "gs_p161_native_module_admission_mcp", "SELFTEST_OK=4\n", [
            (["export_modules", "0", "0", "0"], "modules=1 base=0\n"),
            (["export_modules", "1", "1", "1"], "modules=2 base=1 deps=1\n"),
        ], [
            (["export_modules", "1", "1", "0"], 3),
            (["export_modules", "1", "0", "1"], 3),
            (["badcmd"], 2),
        ]),
        ("p162_native_tensor_attention", "gs_p162_native_tensor_attention", "SELFTEST_OK=5\n", [
            (["causal_mask", "0", "2", "0"], "masked=true\n"),
            (["causal_mask", "2", "2", "0"], "masked=false\n"),
            (["causal_mask", "0", "2", "3"], "masked=false\n"),
            (["fuse_eligible", "y_only"], "fusedAttention=1\n"),
            (["fuse_eligible", "with_weights"], "fusedAttention=0\n"),
        ], [
            (["causal_mask", "-1", "0", "0"], 3),
            (["fuse_eligible", "bogus"], 3),
            (["badcmd"], 2),
        ]),
        ("p163_native_timezone_component", "gs_p163_native_timezone_component", "SELFTEST_OK=3\n", [
            (["link_reuse", "4", "1"], "linked=ok canonical=true status=proven\n"),
            (["check_name", "reminder"], "identity=canonical\n"),
        ], [
            (["link_reuse", "0", "1"], 3),
            (["link_reuse", "4", "2"], 3),
            (["check_name", "tz_next_daily"], 3),
        ]),
        ("p164_native_syntax", "gs_p164_native_syntax", "SELFTEST_OK=14\n", [
            (["prec", "||"], "op=or prec=1 chain=false\n"),
            (["prec", "&&"], "op=and prec=2 chain=false\n"),
            (["prec", "<="], "op=lte prec=4 chain=true\n"),
            (["prec", "*"], "op=mul prec=6 chain=false\n"),
            (["proof_state", "valid"], "status=proven\n"),
            (["proof_state", "invalid"], "status=failed\n"),
            (["proof_state", "unreachable"], "status=unreachable\n"),
        ], [
            (["prec", "^"], 3),
            (["proof_state", "bogus"], 3),
            (["badcmd"], 2),
        ]),
        ("p165_native_fused_c5_shared", "gs_p165_native_fused_c5_shared", "SELFTEST_OK=4\n", [
            (["shared", "100000", "20000", "14500"], "136000\n"),
            (["shared", "2000000000", "0", "14500"], "2900000000\n"),
            (["direct", "100000", "20000", "14500"], "216002\n"),
        ], [
            (["shared", "x", "0", "0"], 3),
            (["direct", "0", "y", "0"], 3),
            (["badcmd"], 2),
        ]),
        ("p166_test_runner", "gs_p166_test_runner", "SELFTEST_OK=4\n", [
            (["discover", "integration/vscode/test-host.cjs"], "selected=false reason=editor_host_excluded\n"),
            (["discover", "test/nested/child.test.cjs"], "selected=true\n"),
            (["parse_opt", "--test-concurrency=1"], "option=valid\n"),
            (["parse_opt", "--test-reporter=tap"], "option=valid\n"),
        ], [
            (["parse_opt", "--gs-invalid-test-option"], 3),
            (["parse_opt", "--unknown"], 3),
            (["badcmd"], 2),
        ]),
        ("p167_zero_dep_mcp_client", "gs_p167_zero_dep_mcp_client", "SELFTEST_OK=3\n", [
            (["filter_env", "() { echo hi; }"], "kept=false reason=shellshock_fn\n"),
            (["filter_env", "/usr/bin:/bin"], "kept=true\n"),
            (["rpc_method", "initialize"], "rpc=ok\n"),
            (["rpc_method", "tools/list"], "rpc=ok\n"),
            (["rpc_method", "tools/call"], "rpc=ok\n"),
        ], [
            (["rpc_method", "gs_nonexistent/method"], 3),
            (["rpc_method", "bad"], 3),
            (["badcmd"], 2),
        ]),
        ("p168_zero_dep_adapters", "gs_p168_zero_dep_adapters", "SELFTEST_OK=9\n", [
            (["is_mig_ts", "foo.ts"], "migration_ts=true\n"),
            (["is_mig_ts", "foo.d.ts"], "migration_ts=false\n"),
            (["is_mig_ts", "bar.mjs"], "migration_ts=false\n"),
            (["static_ts_imports", "0"], "ok=true count=0\n"),
        ], [
            (["static_ts_imports", "1"], 3),
            (["static_ts_imports", "3"], 3),
            (["badcmd"], 2),
        ]),
        ("p169_native_program_object_reuse_apps", "gs_p169_native_program_object_reuse_apps", "SELFTEST_OK=6\n", [
            (["verify_ctx", "dag", "1", "0"], "status=authenticated\n"),
            (["verify_ctx", "objects", "1", "0"], "status=authenticated\n"),
            (["verify_ctx", "source", "0", "0"], "status=authenticated\n"),
        ], [
            (["verify_ctx", "source", "1", "0"], 3),
            (["verify_ctx", "dag", "1", "1"], 3),
            (["verify_ctx", "bogus", "0", "0"], 3),
        ]),
        ("p170_test_priority", "gs_p170_test_priority", "SELFTEST_OK=8\n", [
            (["classify", "changed"], "priority=direct rank=1\n"),
            (["classify", "deleted"], "priority=direct rank=1\n"),
            (["classify", "ambiguous"], "priority=unresolved rank=2\n"),
            (["classify", "sibling"], "priority=file-impact rank=3\n"),
            (["classify", "other"], "priority=remaining rank=4\n"),
            (["check_catalog", "snap1", "snap1"], "catalog=valid\n"),
        ], [
            (["check_catalog", "snap1", "snap2"], 3),
            (["classify", "bogus"], 3),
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

    gate_elf = os.path.join(ROOT, "gate", "gs_core_tests_p161_170_gate.elf")
    gate_c = os.path.join(ROOT, "gate", "gs_core_tests_p161_170_gate.c")
    gate_gs = os.path.join(ROOT, "gate", "gs_core_tests_p161_170_gate.gs")
    check_ok(gate_elf, ["--selftest"], "GATE_SELFTEST_OK=10/10\n")
    check_ok(gate_elf, ["verify-count", "10", "25"], "GATE_PASS suites=10 sha_entries=25\n")
    check_neg(gate_elf, ["verify-count", "9", "25"], 3)
    check_neg(gate_elf, ["verify-count", "10", "24"], 3)
    check_neg(gate_elf, ["badcmd"], 2)
    sha_lines.append(f"{sha256_file(gate_elf)}  gate/gs_core_tests_p161_170_gate.elf")
    sha_lines.append(f"{sha256_file(gate_c)}  gate/gs_core_tests_p161_170_gate.c")
    sha_lines.append(f"{sha256_file(gate_gs)}  gate/gs_core_tests_p161_170_gate.gs")
    sha_lines.append(f"{sha256_file(os.path.join(ROOT, 'build_all.sh'))}  build_all.sh")
    sha_lines.append(f"{sha256_file(os.path.join(ROOT, 'verify_all.py'))}  verify_all.py")

    with open(os.path.join(ROOT, "SHA256SUMS"), "w", encoding="utf-8") as f:
        f.write("\n".join(sha_lines) + "\n")

    print(f"ALL_PASS suites=10/10 parity={total_parity} neg={total_neg} gate_verify=5/5 sha_entries={len(sha_lines)}")

if __name__ == "__main__":
    main()
