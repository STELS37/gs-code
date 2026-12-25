#!/usr/bin/env python3
"""Differential parity & fail-closed verification for wave-91-100 zero-libc ELF64 harnesses."""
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

    # 1. native_visual_composition
    ok("native_visual_composition", ["--selftest"], 0, "SELFTEST_PASS native_visual_composition=8/8")
    ok("native_visual_composition", ["compose_box", 800, 600, 700, 500, 20], 0, "OK compose_box avail_w=760 avail_h=560 fits=1")
    ok("native_visual_composition", ["compose_box", 800, 600, 761, 500, 20], 0, "OK compose_box avail_w=760 avail_h=560 fits=0")
    ok("native_visual_composition", ["compose_box", 40, 40, 10, 10, 21], 1, "ERR=padding_overflow")
    ok("native_visual_composition", ["check_zorder", 4, 3, 1], 0, "OK check_zorder top=3 visible=1")
    ok("native_visual_composition", ["check_zorder", 4, 0, 0], 0, "OK check_zorder top=0 visible=0")
    ok("native_visual_composition", ["check_zorder", 4, 4, 1], 1, "ERR=zorder_oob")

    # 2. evolution
    ok("evolution", ["--selftest"], 0, "SELFTEST_PASS evolution=8/8")
    h_exp = ((1469598103934665603 ^ 7) * 1099511628211 + 42) & 0xffffffffffffffff
    ok("evolution", ["gen_step", 1469598103934665603, 7, 42], 0, f"OK gen_step hash={h_exp} cost=42")
    ok("evolution", ["gen_step", 0, 0, 0], 0, "OK gen_step hash=0 cost=0")
    ok("evolution", ["check_fitness", 120, 100, 50, 30], 0, "OK check_fitness accepted=1 gain=20")
    ok("evolution", ["check_fitness", 100, 100, 50, 50], 0, "OK check_fitness accepted=1 gain=0")
    ok("evolution", ["check_fitness", 120, 100, 50, 51], 1, "ERR=budget_exceeded")
    ok("evolution", ["check_fitness", 99, 100, 50, 10], 1, "ERR=fitness_regression")

    # 3. native_arithmetic_economy
    ok("native_arithmetic_economy", ["--selftest"], 0, "SELFTEST_PASS native_arithmetic_economy=8/8")
    ok("native_arithmetic_economy", ["amortize", 1000, 5, 10], 0, "OK amortize total=1050 avg=105")
    ok("native_arithmetic_economy", ["amortize", 1000, 5, 100], 0, "OK amortize total=1500 avg=15")
    ok("native_arithmetic_economy", ["amortize", 1000, 5, 0], 1, "ERR=invalid_arg")
    ok("native_arithmetic_economy", ["check_allowance", 400, 1000, 1], 0, "OK check_allowance admitted=1 headroom=600")
    ok("native_arithmetic_economy", ["check_allowance", 400, 1000, 0], 1, "ERR=unmeasured_candidate")
    ok("native_arithmetic_economy", ["check_allowance", 1001, 1000, 1], 1, "ERR=allowance_exceeded")

    # 4. native_websocket
    ok("native_websocket", ["--selftest"], 0, "SELFTEST_PASS native_websocket=8/8")
    ok("native_websocket", ["utf8_valid", "hello"], 0, "OK utf8_valid len=5")
    ok("native_websocket", ["utf8_valid", "привет"], 0, "OK utf8_valid len=12")
    ok("native_websocket", ["check_frame", 0, 1, 1, 0, 1], 0, "OK check_frame valid=1")
    ok("native_websocket", ["check_frame", 0, 2, 0, 1, 1], 0, "OK check_frame valid=1")
    ok("native_websocket", ["check_frame", 1, 1, 1, 0, 1], 1, "ERR=reserved_bits")
    ok("native_websocket", ["check_frame", 0, 3, 1, 0, 1], 1, "ERR=bad_opcode")
    ok("native_websocket", ["check_frame", 0, 1, 1, 1, 1], 1, "ERR=server_masked")
    ok("native_websocket", ["check_frame", 0, 1, 0, 0, 1], 1, "ERR=client_unmasked")
    ok("native_websocket", ["check_frame", 0, 9, 1, 0, 0], 1, "ERR=fragmented_control")

    # 5. native_certificate
    ok("native_certificate", ["--selftest"], 0, "SELFTEST_PASS native_certificate=8/8")
    ok("native_certificate", ["check_div", 84, 12, 7], 0, "OK check_div proven=1")
    ok("native_certificate", ["check_div", 0, 7, 0], 0, "OK check_div proven=1")
    ok("native_certificate", ["check_div", 84, 0, 7], 1, "ERR=div_zero")
    ok("native_certificate", ["check_div", 85, 12, 7], 1, "ERR=div_mismatch")
    ok("native_certificate", ["replay_cert", 999, 999, 10, 16], 0, "OK replay_cert verified=1 steps=10")
    ok("native_certificate", ["replay_cert", 999, 998, 10, 16], 1, "ERR=obligation_mismatch")
    ok("native_certificate", ["replay_cert", 999, 999, 17, 16], 1, "ERR=step_limit_exceeded")

    # 6. native_persistent_sequence
    ok("native_persistent_sequence", ["--selftest"], 0, "SELFTEST_PASS native_persistent_sequence=8/8")
    ok("native_persistent_sequence", ["splice_len", 100, 20, 30, 50], 0, "OK splice_len next=120")
    ok("native_persistent_sequence", ["splice_len", 1000000, 500000, 10, 10], 0, "OK splice_len next=1000000")
    ok("native_persistent_sequence", ["splice_len", 10, 11, 0, 1], 1, "ERR=range_oob")
    ok("native_persistent_sequence", ["splice_len", 10, 5, 6, 1], 1, "ERR=range_oob")
    ok("native_persistent_sequence", ["shared_blocks", 64, 2], 0, "OK shared_blocks shared=62 copied=2")
    ok("native_persistent_sequence", ["shared_blocks", 10, 11], 1, "ERR=invalid_arg")

    # 7. native_relation_demand
    ok("native_relation_demand", ["--selftest"], 0, "SELFTEST_PASS native_relation_demand=8/8")
    ok("native_relation_demand", ["index_lookup", 1000, 4, 1], 0, "OK index_lookup scanned=4 mode=index")
    ok("native_relation_demand", ["index_lookup", 3, 10, 1], 0, "OK index_lookup scanned=3 mode=index")
    ok("native_relation_demand", ["index_lookup", 1000, 4, 0], 0, "OK index_lookup scanned=1000 mode=scan")
    ok("native_relation_demand", ["check_demand", 7, 5], 0, "OK check_demand pushdown=1")
    ok("native_relation_demand", ["check_demand", 6, 5], 1, "ERR=missing_key_prefix")

    # 8. native_dns
    ok("native_dns", ["--selftest"], 0, "SELFTEST_PASS native_dns=8/8")
    ok("native_dns", ["check_qname", "example.com"], 0, "OK check_qname labels=2 wire_len=13")
    ok("native_dns", ["check_qname", "a.b.c"], 0, "OK check_qname labels=3 wire_len=7")
    ok("native_dns", ["check_qname", "localhost"], 0, "OK check_qname labels=1 wire_len=11")
    ok("native_dns", ["check_qname", "-bad.com"], 1, "ERR=invalid_qname")
    ok("native_dns", ["check_qname", "bad-.com"], 1, "ERR=invalid_qname")
    ok("native_dns", ["check_qname", "a..b"], 1, "ERR=invalid_qname")
    ok("native_dns", ["match_resp", 42, 42, 0, 1, 1], 0, "OK match_resp accepted=1")
    ok("native_dns", ["match_resp", 42, 43, 0, 1, 1], 1, "ERR=id_mismatch")
    ok("native_dns", ["match_resp", 42, 42, 1, 1, 1], 1, "ERR=bad_opcode")
    ok("native_dns", ["match_resp", 42, 42, 0, 0, 1], 1, "ERR=qtype_mismatch")
    ok("native_dns", ["match_resp", 42, 42, 0, 1, 0], 1, "ERR=qclass_mismatch")

    # 9. native_components
    ok("native_components", ["--selftest"], 0, "SELFTEST_PASS native_components=8/8")
    ok("native_components", ["link_graph", 3, 4, 1], 0, "OK link_graph linked=1 total=7")
    ok("native_components", ["link_graph", 3, 4, 0], 1, "ERR=contract_mismatch")
    ok("native_components", ["check_identity", 55, 55, 1], 0, "OK check_identity reused=1")
    ok("native_components", ["check_identity", 55, 56, 1], 1, "ERR=identity_mismatch")
    ok("native_components", ["check_identity", 55, 55, 0], 1, "ERR=stale_revision")

    # 10. native_viewport
    ok("native_viewport", ["--selftest"], 0, "SELFTEST_PASS native_viewport=8/8")
    ok("native_viewport", ["demand_window", 1000000, 999990, 25], 0, "OK demand_window start=999990 end=1000000 count=10")
    ok("native_viewport", ["demand_window", 100, 20, 10], 0, "OK demand_window start=20 end=30 count=10")
    ok("native_viewport", ["demand_window", 100, 150, 10], 0, "OK demand_window start=100 end=100 count=0")
    ok("native_viewport", ["check_scroll", 500, 1000, 600], 0, "OK check_scroll clamped=400 max=400")
    ok("native_viewport", ["check_scroll", 150, 1000, 600], 0, "OK check_scroll clamped=150 max=400")
    ok("native_viewport", ["check_scroll", 150, 400, 600], 0, "OK check_scroll clamped=0 max=0")

    print(f"WAVE_91_100_PARITY_PASS {passed}/{passed}")

if __name__ == "__main__":
    main()
