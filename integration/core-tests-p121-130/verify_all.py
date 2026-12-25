#!/usr/bin/env python3
import hashlib
import os
import subprocess
import sys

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
    H1 = "1" * 64
    H2 = "2" * 64
    Z0 = "0" * 64

    suites = [
        ("p121_behavior", "gs_p121_behavior", "SELFTEST_OK=8\n", [
            (["verify", H1, H1, H1, H1, "70", "70", "70", "70", "70", "70", "1", "1"], "passed none\n"),
            (["verify", H1, H2, H1, H2, "70", "70", "70", "130", "70", "130", "1", "1"], "failed debit-positive,preview-reflects-transfer\n"),
            (["verify", H1, H1, H1, H1, "70", "70", "70", "70", "70", "70", "0", "0"], "incomplete none\n"),
            (["verify", H1, H2, H1, H2, "70", "70", "130", "130", "130", "130", "1", "1"], "passed none\n"),
            (["verify", H1, H1, H1, H1, "999", "70", "70", "70", "70", "70", "1", "1"], "failed debit-positive\n"),
        ], [
            (["verify", H1, H2, H1, H1, "70", "70", "70", "70", "70", "70", "1", "1"], 3),
            (["verify", Z0, H2, Z0, H2, "70", "70", "70", "70", "70", "70", "1", "1"], 3),
            (["badcmd"], 2),
        ]),
        ("p122_greenchat_native", "gs_p122_greenchat_native", "SELFTEST_OK=9\n", [
            (["valid_message_len", "hello greenchat", "100"], "true\n"),
            (["valid_message_len", "", "100"], "false\n"),
            (["clamp_fee_bps", "900"], "500\n"),
            (["escrow_fee_scaled", "100000", "150"], "15000000\n"),
            (["escrow_net_scaled", "100000", "150"], "985000000\n"),
            (["can_lock_escrow", "50000", "25000", "false"], "true\n"),
            (["can_lock_escrow", "50000", "25000", "true"], "false\n"),
            (["fill_within_slippage", "10000", "10050", "50"], "true\n"),
            (["fill_within_slippage", "10000", "10051", "50"], "false\n"),
            (["bounded_fill_amount", "500", "300"], "300\n"),
        ], [
            (["escrow_fee_scaled", "-1", "100"], 3),
            (["can_lock_escrow", "100", "10", "maybe"], 3),
            (["badcmd"], 2),
        ]),
        ("p123_migration_elf_scanner", "gs_p123_migration_elf_scanner", "SELFTEST_OK=17\n", [
            (["summary"], "schema=gs-code/zero-rewrite-scan-v1 files=2 total=17 verified=15 candidate=0 retained=2 blockers=2\n"),
            (["classify", "billing.py#clamp_payout"], "verified-elf inferred=true record=false\n"),
            (["classify", "escrow.ts#settleOrder"], "verified-elf inferred=false record=true\n"),
            (["classify", "billing.py#load_account_from_disk"], "retained-host inferred=false record=false\n"),
            (["classify", "escrow.ts#logAudit"], "retained-host inferred=false record=false\n"),
        ], [
            (["classify", "missing.py#nope"], 3),
            (["classify"], 2),
            (["badcmd"], 2),
        ]),
        ("p124_migration_host_bridge", "gs_p124_migration_host_bridge", "SELFTEST_OK=11\n", [
            (["payout_net", "12000", "2000", "10000"], "10000\n"),
            (["payout_net", "5000", "1000", "12000"], "4000\n"),
            (["payout_net", "100", "500", "1000", "fallback"], "-401\n"),
            (["risk_delta", "900", "250"], "650\n"),
            (["risk_delta", "250", "900"], "650\n"),
            (["transfer_allowed", "5000", "10000", "false"], "true\n"),
            (["transfer_allowed", "50000", "100000", "false"], "false\n"),
            (["transfer_allowed", "50000", "100000", "true"], "true\n"),
            (["transfer_allowed", "200000", "100000", "true"], "false\n"),
        ], [
            (["payout_net", "100", "500", "1000"], 3),
            (["risk_delta", "-1", "100"], 3),
            (["transfer_allowed", "-1", "10000", "true"], 3),
        ]),
        ("p125_migration_native_elf", "gs_p125_migration_native_elf", "SELFTEST_OK=6\n", [
            (["greet", "hi", "alice"], "hi: alice\n"),
            (["clamp_abs", "-50", "100"], "51\n"),
            (["clamp_abs", "0", "10"], "1\n"),
            (["clamp_abs", "500", "200"], "200\n"),
            (["echo", "hello"], "hello\n"),
            (["echo", "мир"], "мир\n"),
            (["readTotal", "42"], "42\n"),
            (["inspect", "pos"], "proof-failed\n"),
            (["inspect", "host_io"], "retained-host\n"),
            (["inspect", "echo"], "verified region-utf16le-v1\n"),
            (["inspect", "readTotal"], "verified record-inputs\n"),
        ], [
            (["clamp_abs", "2000", "100"], 3),
            (["readTotal", "-1"], 3),
            (["inspect", "unknown"], 3),
        ]),
        ("p126_migration_text_region_elf", "gs_p126_migration_text_region_elf", "SELFTEST_OK=4\n", [
            (["format_receipt_tag", "INV", "42"], "INV:42\n"),
            (["format_receipt_tag", "Чек", "мир"], "Чек:мир\n"),
            (["format_receipt_tag", "🚀", "🔥"], "🚀:🔥\n"),
            (["labelOrder", "ORD", "9001"], "ORD-9001\n"),
            (["sameTag", "abc", "abc"], "true\n"),
            (["sameTag", "abc", "def"], "false\n"),
            (["sameTag", "🚀", "🚀"], "true\n"),
            (["badge_label", "Alice", "true"], "VIP:Alice\n"),
            (["badge_label", "Bob", "false"], "Bob\n"),
            (["bounded_tag", "alpha", "2"], "HIGH:alpha\n"),
            (["bounded_tag", "beta", "1"], "beta\n"),
        ], [
            (["bounded_tag", "gamma", "5"], 3),
            (["bounded_tag", "delta", "-1"], 3),
            (["badge_label", "Eve", "nope"], 3),
        ]),
        ("p127_evolution_agenda", "gs_p127_evolution_agenda", "SELFTEST_OK=6\n", [
            (["step", "0", "1", "1"], "action=design-experiment automatic=false linked=1 proof_hit=0 storage_hit=0\n"),
            (["step", "1", "2", "3"], "action=verify automatic=true linked=2 proof_hit=1 storage_hit=0\n"),
            (["step", "2", "2", "3"], "action=measure automatic=false linked=2 proof_hit=1 storage_hit=0\n"),
            (["step", "3", "1", "1"], "action=closed automatic=false linked=1 proof_hit=0 storage_hit=0\n"),
            (["advance", "1"], "status=verified verdict=positive next=2\n"),
            (["advance", "2"], "status=not-pending\n"),
        ], [
            (["step", "1", "0", "1"], 3),
            (["step", "9", "1", "1"], 3),
            (["advance", "9"], 3),
        ]),
        ("p128_evolution_generalize_structural", "gs_p128_evolution_generalize_structural", "SELFTEST_OK=5\n", [
            (["equiv", "baseline", "add", "3", "1", "baseline", "add", "3", "1"], "true\n"),
            (["equiv", "baseline", "add", "3", "1", "inputs", "add", "3", "1"], "false\n"),
            (["equiv", "baseline", "add", "3", "1", "baseline", "add", "4", "1"], "false\n"),
            (["equiv", "baseline", "mul", "2", "0", "baseline", "mul", "2", "0"], "true\n"),
        ], [
            (["family", "bad", "add", "3", "1"], 3),
            (["family", "baseline", "xor", "3", "1"], 3),
            (["family", "baseline", "add", "3", "9"], 3),
        ]),
        ("p129_evolution_parametric", "gs_p129_evolution_parametric", "SELFTEST_OK=6\n", [
            (["instantiate", "mul", "add", "fee*2", "fee*2"], "match=true params=1 identity=canonical_mul_add\n"),
            (["instantiate", "mul", "add", "fee*2", "7"], "match=false\n"),
            (["instantiate", "mul", "add", "p+1", "p+1"], "match=true params=1 identity=canonical_mul_add\n"),
            (["verify_forged", "mul", "add"], "valid=true\n"),
            (["verify_forged", "add", "add"], "valid=false\n"),
        ], [
            (["instantiate", "div", "add", "1", "1"], 3),
            (["instantiate", "mul", "xor", "1", "1"], 3),
            (["badcmd"], 2),
        ]),
        ("p130_evolution_economy", "gs_p130_evolution_economy", "SELFTEST_OK=5\n", [
            (["observe", "first", "1234", "512"], "mode=evaluated inserted=1 reused=false timing=1 stored_cost=1 wall_ns=1234 bytes=512\n"),
            (["observe", "reuse", "1234", "512"], "mode=reused inserted=0 reused=true timing=1 stored_cost=0 prior_ns=1234 bytes=512\n"),
            (["observe", "fresh", "2345", "512"], "mode=evaluated inserted=0 reused=false timing=1 stored_cost=0 wall_ns=2345 bytes=512\n"),
            (["bundle_check", "timing"], "included=false\n"),
            (["bundle_check", "proposal"], "included=true\n"),
            (["bundle_check", "evidence"], "included=true\n"),
        ], [
            (["observe", "first", "0", "512"], 3),
            (["observe", "bogus", "10", "10"], 3),
            (["bundle_check", "secret"], 3),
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

    gate_elf = os.path.join(ROOT, "gate", "gs_core_tests_p121_130_gate.elf")
    gate_c = os.path.join(ROOT, "gate", "gs_core_tests_p121_130_gate.c")
    check_ok(gate_elf, ["--selftest"], "GATE_SELFTEST_OK=10/10\n")
    check_ok(gate_elf, ["verify-count", "10", "40"], "GATE_PASS suites=10 sha_entries=40\n")
    check_neg(gate_elf, ["verify-count", "9", "40"], 3)
    check_neg(gate_elf, ["verify-count", "10", "39"], 3)
    check_neg(gate_elf, ["badcmd"], 2)
    h_gate_elf = sha256_file(gate_elf)
    h_gate_c = sha256_file(gate_c)
    sha_lines.append(f"{h_gate_elf}  gate/gs_core_tests_p121_130_gate.elf")
    sha_lines.append(f"{h_gate_c}  gate/gs_core_tests_p121_130_gate.c")
    sha_lines.append(f"{sha256_file(os.path.join(ROOT, 'build_all.sh'))}  build_all.sh")
    sha_lines.append(f"{sha256_file(os.path.join(ROOT, 'verify_all.py'))}  verify_all.py")

    with open(os.path.join(ROOT, "SHA256SUMS"), "w", encoding="utf-8") as f:
        f.write("\n".join(sha_lines) + "\n")

    print(f"ALL_PASS suites=10/10 parity={total_parity} neg={total_neg} gate_verify=5/5 sha_entries={len(sha_lines)}")

if __name__ == "__main__":
    main()
