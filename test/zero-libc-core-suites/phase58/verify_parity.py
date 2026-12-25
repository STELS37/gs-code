#!/usr/bin/env python3
"""Differential parity + negative fail-closed tests for Phase 58 agent_ecosystem_core_harness.elf."""
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "agent_ecosystem_core_harness.elf")


def run(args):
    p = subprocess.run(
        ["env", "-i", "PATH=", ELF, *args],
        capture_output=True,
        text=True,
    )
    return p.returncode, p.stdout.strip()


def main():
    cases = [
        (["--selftest"], 0, "SELFTEST_PASS agent_ecosystem=8/8"),
        (["guide", "start"], 0, "workflows=9 full_bytes=1280 proj_bytes=420 linux_exec=0 application=0 detail_ptrs=1"),
        (["guide", "portability"], 0, "workflows=9 full_bytes=1280 proj_bytes=860 linux_exec=1 application=1 detail_ptrs=1"),
        (["guide", "full"], 0, "workflows=9 full_bytes=1280 proj_bytes=1280 linux_exec=1 application=1 detail_ptrs=1"),
        (["guide", "unknown"], 2, "ERR=bad_topic"),
        (["onboard", "init"], 0, "revision=0 functionCount=0 initialized=1"),
        (["onboard", "dup_init"], 2, "ERR=already_initialized"),
        (["onboard", "quote_v1", "100", "20"], 0, "revision=1 quote=2000"),
        (["onboard", "quote_v2", "100", "20"], 0, "revision=2 quote=2500"),
        (["onboard", "bad"], 2, "ERR=bad_action"),
        (["mode", "research"], 0, "available=1 community=available steps=5"),
        (["mode", "native"], 0, "available=1 community=deferred steps=4"),
        (["mode", "tensor"], 0, "available=1 community=deferred steps=3"),
        (["mode", "physical"], 0, "available=1 community=deferred steps=3"),
        (["mode", "bogus"], 2, "ERR=bad_mode"),
        (["repair", "1"], 0, "status=search-exhausted solved=0 verdict=none external_checks=0 constructive_sites=3"),
        (["repair", "2"], 0, "status=solution solved=1 verdict=positive external_checks=0 constructive_sites=3"),
        (["repair", "0"], 2, "ERR=bad_budget"),
        (["claim", "1", "0"], 0, "worker1=verified worker2=already_claimed verdict=positive inserted=1 reusedEvidence=0"),
        (["claim", "1", "1"], 0, "worker1=verified worker2=already_claimed verdict=positive inserted=0 reusedEvidence=1"),
        (["claim", "0", "0"], 2, "ERR=both_baseline_and_candidate_required"),
        (["kv", "3", "4"], 0, "uniquePages=1 caches=2 fork=3,4"),
        (["phys", "7", "3", "17", "23"], 0, "result=16 mem0=17 mem1=27"),
        (["unknown"], 2, "ERR=unknown_cmd"),
        ([], 2, "ERR=missing_cmd"),
    ]

    passed = 0
    for args, exp_rc, exp_out in cases:
        rc, out = run(args)
        if rc != exp_rc or out != exp_out:
            print(f"FAIL args={args} got=({rc}, {out!r}) exp=({exp_rc}, {exp_out!r})")
            sys.exit(1)
        passed += 1

    print(f"PARITY_PASS {passed}/{len(cases)}")


if __name__ == "__main__":
    main()
