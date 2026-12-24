#!/usr/bin/env python3
"""
100% self-contained in-repo verifier for GreenChat Unified Core v49 (pure-GS ELF64).
Zero /tmp dependencies, zero .js/.mjs, tests 9-scalar raw ABI directly on compiled ELF64.
"""
import os
import struct
import subprocess
import sys
import time
from pathlib import Path

F_PINNED = 2
E3_RE_RV = 1 << 48
E3_AT_EX = 1 << 49
E3_GP_MM = 1 << 50
E3_CA_AG = 1 << 51
CA_AG_LIMIT = 1298798110310400


def run_elf(elf_path: str, args: tuple[int, ...]) -> tuple[int, float]:
    assert len(args) == 9
    stdin_bytes = b"".join(struct.pack("<q", a) for a in args)
    t0 = time.perf_counter()
    p = subprocess.run([elf_path], input=stdin_bytes, capture_output=True, check=False)
    dt_ms = (time.perf_counter() - t0) * 1000.0
    if p.returncode != 0 or len(p.stdout) != 8:
        raise RuntimeError(f"ELF failure rc={p.returncode} out_len={len(p.stdout)} args={args} err={p.stderr!r}")
    return struct.unpack("<q", p.stdout)[0], dt_ms


def main() -> None:
    elf = os.environ.get("GC_CORE_ELF", sys.argv[1] if len(sys.argv) > 1 else "")
    assert elf and Path(elf).exists(), f"Missing compiled GreenChat ELF: {elf}"

    latencies = []
    passed = 0

    # 1. Positive baseline cases (valid ma=10, pc=1, ns within limits)
    for idx in range(20):
        lt = 2000 + idx * 10
        rt = 2500 + idx * 10
        ns = rt + (idx % 5)
        out, dt = run_elf(elf, (lt, rt, ns, 10, 1, 0, 0, 0, E3_CA_AG))
        assert not (90001 <= out <= 90191), f"unexpected error code {out} on baseline idx={idx}"
        latencies.append(dt)
        passed += 1

    # 2. Fail-closed v49 ext3_flags error codes (90188..90191) + base fail-closed (90003, 90005)
    fail_cases = [
        ("invalid_ma_pc_fail_closed", (2000, 2500, 2501, 0, 0, 0, 0, 0, 0), 90003),
        ("ttl_precedence_over_ca_ag", (2000, 2500, 2500 + CA_AG_LIMIT + 1, 10, 1, 0, 0, 0, E3_CA_AG), 90005),
        ("route_epoch_revoked", (2000, 2500, 2501, 10, 1, 0, 0, 0, E3_RE_RV), 90188),
        ("audit_token_expired", (2000, 2500, 2501, 10, 1, 0, 0, 0, E3_AT_EX), 90189),
        ("gateway_pin_mismatch", (2000, 2500, 2501, 10, 1, 0, 0, 0, E3_GP_MM), 90190),
        ("cluster_anchor_age_exceeded", (2000, 2500, 2500 + CA_AG_LIMIT + 1, 10, 1, F_PINNED, 0, 0, E3_CA_AG), 90191),
        ("priority_re_rv_over_at_ex", (2000, 2500, 2501, 10, 1, 0, 0, 0, E3_RE_RV | E3_AT_EX), 90188),
        ("priority_at_ex_over_gp_mm", (2000, 2500, 2501, 10, 1, 0, 0, 0, E3_AT_EX | E3_GP_MM), 90189),
        ("priority_gp_mm_over_ca_ag", (2000, 2500, 2500 + CA_AG_LIMIT + 100, 10, 1, F_PINNED, 0, 0, E3_GP_MM | E3_CA_AG), 90190),
    ]
    for name, args, expected in fail_cases:
        out, dt = run_elf(elf, args)
        assert out == expected, f"{name}: got {out}, expected {expected}"
        latencies.append(dt)
        passed += 1

    # 3. Exact boundary check: ns - max(lt, rt) == CA_AG_LIMIT must NOT trigger 90191
    out_eq, dt_eq = run_elf(elf, (2000, 2500, 2500 + CA_AG_LIMIT, 10, 1, F_PINNED, 0, 0, E3_CA_AG))
    assert out_eq != 90191, f"boundary exact limit triggered 90191"
    latencies.append(dt_eq)
    passed += 1

    # 4. Determinism check (same input -> identical output across 20 runs)
    ref_out, _ = run_elf(elf, (2000, 2500, 2510, 10, 1, 0, 0, 0, 0))
    for _ in range(20):
        out, dt = run_elf(elf, (2000, 2500, 2510, 10, 1, 0, 0, 0, 0))
        assert out == ref_out, f"non-deterministic output {out} != {ref_out}"
        latencies.append(dt)
        passed += 1

    latencies.sort()
    p50 = latencies[len(latencies) // 2]
    p95 = latencies[int(len(latencies) * 0.95)]
    print(f"GREENCHAT_V49_STANDALONE=PASS cases={passed}/{passed} p50={p50:.2f}ms p95={p95:.2f}ms")


if __name__ == "__main__":
    main()
