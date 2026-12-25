#!/usr/bin/env python3
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(HERE, "native_language_budget_core_harness.elf")


def run(*args):
    p = subprocess.run(
        [BIN, *args],
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    return p.returncode, p.stdout.strip(), p.stderr.strip()


CASES = [
    (("--selftest",), 0, "SELFTEST_PASS native_language_budget=8/8"),
    # KV reservation sizing
    (("kv_reserved_bytes", "3", "2", "4", "16", "0"), 0, "OK kv_reserved_bytes bytes=0"),
    (("kv_reserved_bytes", "3", "2", "4", "16", "1"), 0, "OK kv_reserved_bytes bytes=3072"),
    (("kv_reserved_bytes", "3", "2", "4", "16", "2"), 0, "OK kv_reserved_bytes bytes=6144"),
    (("kv_reserved_bytes", "3", "2", "4", "16", "10"), 0, "OK kv_reserved_bytes bytes=30720"),
    (("kv_reserved_bytes", "0", "2", "4", "16", "1"), 1, "ERR=invalid_or_overflow"),
    # KV pages needed
    (("kv_pages_needed", "0", "16"), 0, "OK kv_pages_needed pages=0"),
    (("kv_pages_needed", "1", "16"), 0, "OK kv_pages_needed pages=1"),
    (("kv_pages_needed", "16", "16"), 0, "OK kv_pages_needed pages=1"),
    (("kv_pages_needed", "17", "16"), 0, "OK kv_pages_needed pages=2"),
    (("kv_pages_needed", "160", "16"), 0, "OK kv_pages_needed pages=10"),
    (("kv_pages_needed", "5", "0"), 1, "ERR=invalid_arg"),
    # Shared KV + tail copy accounting
    (("shared_kv_budget", "3072", "3072", "0"), 0, "OK shared_kv_budget total=6144"),
    (("shared_kv_budget", "3072", "3072", "3072"), 0, "OK shared_kv_budget total=9216"),
    # Memory budget admission
    (("check_budget", "8192", "8191"), 1, "ERR=GS_MODEL_MEMORY_BUDGET selected=null"),
    (("check_budget", "8192", "8192"), 0, "OK check_budget peak=8192 budget=8192 headroom=0"),
    (("check_budget", "8192", "10240"), 0, "OK check_budget peak=8192 budget=10240 headroom=2048"),
    # Logits buffer sizing
    (("logits_bytes", "3", "64", "all"), 0, "OK logits_bytes bytes=768"),
    (("logits_bytes", "3", "64", "last"), 0, "OK logits_bytes bytes=256"),
    (("logits_bytes", "7", "64", "all"), 0, "OK logits_bytes bytes=1792"),
    (("logits_bytes", "7", "64", "first"), 1, "ERR=invalid_mode"),
    # Route cost selection
    (("route_select", "100", "60", "130"), 0, "OK route_select idx=1 ns=60"),
    (("route_select", "50", "80", "90"), 0, "OK route_select idx=0 ns=50"),
    (("route_select", "100", "90", "40"), 0, "OK route_select idx=2 ns=40"),
    # Immutable parameter handle check
    (("check_binding", "1"), 0, "OK check_binding immutable=1"),
    (("check_binding", "0"), 1, "ERR=non_immutable_handle"),
]


def main():
    passed = 0
    for idx, (args, exp_rc, exp_out) in enumerate(CASES, 1):
        rc, out, err = run(*args)
        if rc != exp_rc or out != exp_out:
            print(f"FAIL [{idx}] args={args} got rc={rc} out={out!r} err={err!r} expected rc={exp_rc} out={exp_out!r}")
            sys.exit(1)
        passed += 1
    print(f"PARITY_PASS {passed}/{len(CASES)}")


if __name__ == "__main__":
    main()
