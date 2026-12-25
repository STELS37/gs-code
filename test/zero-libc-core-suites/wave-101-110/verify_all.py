#!/usr/bin/env python3
"""Differential parity & fail-closed verification for wave-101-110 zero-libc ELF64 harnesses."""
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))

def run_elf(suite, *args):
    elf = os.path.join(ROOT, suite, f"{suite}_core_harness.elf")
    p = subprocess.run([elf, *map(str, args)], env={"PATH": ""}, capture_output=True, text=True)
    return p.returncode, p.stdout.strip(), p.stderr.strip()

def check(suite, args, exp_rc, exp_out):
    rc, out, err = run_elf(suite, *args)
    if rc != exp_rc or out != exp_out:
        print(f"FAIL {suite} {args}: got rc={rc} out={out!r} err={err!r}, expected rc={exp_rc} out={exp_out!r}", file=sys.stderr)
        sys.exit(1)

def main():
    passed = 0

    def ok(suite, args, exp_rc, exp_out):
        nonlocal passed
        check(suite, args, exp_rc, exp_out)
        passed += 1

    # 1. native_tensor_portfolio
    ok("native_tensor_portfolio", ["--selftest"], 0, "SELFTEST_PASS native_tensor_portfolio=8/8")
    ok("native_tensor_portfolio", ["reclaim_cap", 1024, 256, 2048], 0, "OK reclaim_cap live=256 reclaimed=768")
    ok("native_tensor_portfolio", ["reclaim_cap", 1024, 1025, 2048], 1, "ERR=live_exceeds_pinned")
    ok("native_tensor_portfolio", ["reclaim_cap", 2049, 256, 2048], 1, "ERR=cap_exceeded")
    ok("native_tensor_portfolio", ["check_lease", 0, 0, 0], 0, "OK check_lease state=admitted leaked=0")
    ok("native_tensor_portfolio", ["check_lease", 1, 0, 1], 0, "OK check_lease state=deferred leaked=0")
    ok("native_tensor_portfolio", ["check_lease", 0, 1, 0], 1, "ERR=pressure_blocked")

    # 2. native_state_maintenance
    ok("native_state_maintenance", ["--selftest"], 0, "SELFTEST_PASS native_state_maintenance=8/8")
    ok("native_state_maintenance", ["pack_reclaim", 100, 73], 0, "OK pack_reclaim kept=73 reclaimed=27")
    ok("native_state_maintenance", ["pack_reclaim", 100, 101], 1, "ERR=invalid_arg")
    ok("native_state_maintenance", ["check_publish", 5, 5, 1], 0, "OK check_publish winner=1 rev=6")
    ok("native_state_maintenance", ["check_publish", 5, 6, 1], 1, "ERR=cas_conflict")
    ok("native_state_maintenance", ["check_publish", 5, 5, 0], 1, "ERR=corrupt_frame")

    # 3. evolution_knowledge_exchange
    ok("evolution_knowledge_exchange", ["--selftest"], 0, "SELFTEST_PASS evolution_knowledge_exchange=8/8")
    ok("evolution_knowledge_exchange", ["import_delta", 7, 3, 1], 0, "OK import_delta imported=1")
    ok("evolution_knowledge_exchange", ["import_delta", 6, 3, 1], 1, "ERR=scope_denied")
    ok("evolution_knowledge_exchange", ["import_delta", 7, 3, 0], 1, "ERR=equality_failed")
    ok("evolution_knowledge_exchange", ["peer_sync", 10, 8, 3], 0, "OK peer_sync added=5 total=15")
    ok("evolution_knowledge_exchange", ["peer_sync", 10, 3, 4], 1, "ERR=invalid_arg")

    # 4. native_journal_object_pages
    ok("native_journal_object_pages", ["--selftest"], 0, "SELFTEST_PASS native_journal_object_pages=8/8")
    ok("native_journal_object_pages", ["page_range", 10000, 4096, 0], 0, "OK page_range off=0 len=4096")
    ok("native_journal_object_pages", ["page_range", 10000, 4096, 2], 0, "OK page_range off=8192 len=1808")
    ok("native_journal_object_pages", ["page_range", 10000, 4096, 3], 1, "ERR=page_oob")
    ok("native_journal_object_pages", ["verify_page", 42, 42, 2, 2], 0, "OK verify_page valid=1")
    ok("native_journal_object_pages", ["verify_page", 42, 42, 2, 3], 1, "ERR=ordinal_mismatch")
    ok("native_journal_object_pages", ["verify_page", 42, 43, 2, 2], 1, "ERR=page_hash_mismatch")

    # 5. evolution_generalize
    ok("evolution_generalize", ["--selftest"], 0, "SELFTEST_PASS evolution_generalize=8/8")
    ok("evolution_generalize", ["bind_arg", 2, 3, 1], 0, "OK bind_arg bound=2")
    ok("evolution_generalize", ["bind_arg", 3, 3, 1], 1, "ERR=arity_oob")
    ok("evolution_generalize", ["bind_arg", 1, 3, 0], 1, "ERR=contract_mismatch")
    ok("evolution_generalize", ["check_transplant", 0, 1], 0, "OK check_transplant accepted=1")
    ok("evolution_generalize", ["check_transplant", 1, 1], 1, "ERR=joint_fragment_unsafe")
    ok("evolution_generalize", ["check_transplant", 0, 0], 1, "ERR=unverified_local")

    # 6. native_material
    ok("native_material", ["--selftest"], 0, "SELFTEST_PASS native_material=8/8")
    ok("native_material", ["blend_channel", 200, 100, 255], 0, "OK blend_channel out=200")
    ok("native_material", ["blend_channel", 200, 100, 0], 0, "OK blend_channel out=100")
    ok("native_material", ["blend_channel", 255, 0, 128], 0, "OK blend_channel out=128")
    ok("native_material", ["blend_channel", 0, 255, 128], 0, "OK blend_channel out=127")
    ok("native_material", ["blend_channel", 256, 0, 128], 1, "ERR=invalid_arg")
    ok("native_material", ["gradient_phase", 50, 0, 100], 0, "OK gradient_phase q=127")
    ok("native_material", ["gradient_phase", 10, 20, 100], 0, "OK gradient_phase q=0")
    ok("native_material", ["gradient_phase", 200, 20, 100], 0, "OK gradient_phase q=255")
    ok("native_material", ["gradient_phase", 50, 100, 100], 1, "ERR=degenerate_axis")

    # 7. native_relations_store
    ok("native_relations_store", ["--selftest"], 0, "SELFTEST_PASS native_relations_store=8/8")
    ok("native_relations_store", ["journal_cas", 10, 10, 1], 0, "OK journal_cas next_head=11")
    ok("native_relations_store", ["journal_cas", 9, 10, 1], 1, "ERR=stale_cursor")
    ok("native_relations_store", ["journal_cas", 10, 10, 0], 1, "ERR=corrupt_record")
    ok("native_relations_store", ["feed_page", 100, 90, 25], 0, "OK feed_page start=90 count=10 head=100")
    ok("native_relations_store", ["feed_page", 100, 20, 15], 0, "OK feed_page start=20 count=15 head=100")

    # 8. native_path
    ok("native_path", ["--selftest"], 0, "SELFTEST_PASS native_path=8/8")
    ok("native_path", ["winding_fill", 2, 0], 0, "OK winding_fill inside=1")
    ok("native_path", ["winding_fill", 2, 1], 0, "OK winding_fill inside=0")
    ok("native_path", ["winding_fill", 3, 1], 0, "OK winding_fill inside=1")
    ok("native_path", ["winding_fill", 0, 0], 0, "OK winding_fill inside=0")
    ok("native_path", ["check_contour", 3, 1], 0, "OK check_contour valid=1 points=3")
    ok("native_path", ["check_contour", 2, 1], 1, "ERR=degenerate_contour")
    ok("native_path", ["check_contour", 2, 0], 0, "OK check_contour valid=1 points=2")
    ok("native_path", ["check_contour", 1, 0], 1, "ERR=degenerate_contour")

    # 9. native_crypto
    ok("native_crypto", ["--selftest"], 0, "SELFTEST_PASS native_crypto=8/8")
    x = 0x0123456789abcdef
    for r in [0, 1, 13, 17, 63, 64]:
        k = r & 63
        rl = ((x << k) | (x >> (64 - k))) & 0xffffffffffffffff if k else x
        rr = ((x >> k) | (x << (64 - k))) & 0xffffffffffffffff if k else x
        ok("native_crypto", ["rotl64", x, r], 0, f"OK rotl64 val={rl}")
        ok("native_crypto", ["rotr64", x, r], 0, f"OK rotr64 val={rr}")

    # 10. native_postgres_scram
    ok("native_postgres_scram", ["--selftest"], 0, "SELFTEST_PASS native_postgres_scram=8/8")
    ok("native_postgres_scram", ["select_mech", 1, 1, 1], 0, "OK select_mech mech=SCRAM-SHA-256-PLUS")
    ok("native_postgres_scram", ["select_mech", 0, 1, 1], 1, "ERR=plus_required")
    ok("native_postgres_scram", ["select_mech", 0, 1, 0], 0, "OK select_mech mech=SCRAM-SHA-256")
    ok("native_postgres_scram", ["select_mech", 0, 0, 0], 1, "ERR=no_supported_mech")
    ok("native_postgres_scram", ["check_auth_ok", 1, 0], 0, "OK check_auth_ok authenticated=1")
    ok("native_postgres_scram", ["check_auth_ok", 0, 0], 1, "ERR=unverified_server_proof")
    ok("native_postgres_scram", ["check_auth_ok", 1, 1], 1, "ERR=session_terminal")

    print(f"WAVE_101_110_PARITY_PASS {passed}/{passed}")

if __name__ == "__main__":
    main()
