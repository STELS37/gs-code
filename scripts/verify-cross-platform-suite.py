#!/usr/bin/env python3
"""Unified Pillar 4 cross-platform exam aggregator runner.

Executes all 4 verified multi-target exams via scripts/gs-multi-target-router.py
and checks honest alignment with ci/platform-capabilities.json and gs.projects.jsonl.

Strictly NOT named scripts/test-*.py. Zero new .c, zero .bak*, zero live ELF writes.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import time
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
CAPS_JSON = ROOT / "ci" / "platform-capabilities.json"
PASSPORT = ROOT / "gs.projects.jsonl"

EXAMS: tuple[tuple[str, str, str], ...] = (
    ("router_kv_fnv", "scripts/verify-multi-target-router-exam.py", "MULTI_TARGET_ROUTER_EXAM_PASS "),
    ("linear_mem_io", "scripts/verify-multi-target-linear-mem-io-exam.py", "MULTI_TARGET_LINEAR_MEM_IO_EXAM_PASS "),
    ("game_1200_ticks", "scripts/verify-multi-target-game-1200-exam.py", "MULTI_TARGET_GAME_1200_EXAM_PASS "),
    ("game_replay_bench", "scripts/verify-multi-target-game-replay-bench.py", "MULTI_TARGET_GAME_REPLAY_BENCH_PASS "),
)


def check_capabilities() -> dict[str, Any]:
    doc = json.loads(CAPS_JSON.read_text(encoding="utf-8"))
    targets = doc.get("targets", {})
    caps = doc.get("capabilities", {})

    for t in ("aarch64-linux-elf64", "wasm32-mvp"):
        assert targets.get(t, {}).get("exec_verified") is True, f"{t} must have exec_verified=true"
    for c in ("linear_memory", "io_framed"):
        sup = caps.get(c, {}).get("support", {})
        assert sup.get("aarch64-linux-elf64") == "supported", f"{c} aarch64 mismatch"
        assert sup.get("wasm32-mvp") == "supported", f"{c} wasm32 mismatch"
        assert sup.get("x86_64-linux-elf64") == "supported", f"{c} x86_64 must be supported"
    for c in ("audio", "graphics", "network"):
        sup = caps.get(c, {}).get("support", {})
        assert sup.get("aarch64-linux-elf64") == "planned", f"{c} aarch64 must stay honestly planned"
        assert sup.get("wasm32-mvp") == "planned", f"{c} wasm32 must stay honestly planned"

    return {
        "aarch64_exec_verified": True,
        "wasm32_exec_verified": True,
        "matrix_status": doc.get("universality_matrix", {}).get("cross_platform_two_targets", {}).get("status"),
        "honest_planned_preserved": True,
    }


def check_passport() -> dict[str, Any]:
    if not PASSPORT.is_file():
        return {"present": False, "rows": 0, "has_cross_platform_entry": False}
    rows = [json.loads(line) for line in PASSPORT.read_text(encoding="utf-8").splitlines() if line.strip()]
    has_cp = any("cross-platform" in json.dumps(r) or "gs-code" in str(r.get("project", r.get("id", ""))) for r in rows)
    return {"present": True, "rows": len(rows), "has_gs_or_cross_platform_entry": has_cp}


def main() -> int:
    ap = argparse.ArgumentParser(description="Run unified GS cross-platform exam suite")
    ap.add_argument("--json", action="store_true", help="Emit JSON report")
    args = ap.parse_args()

    t_all0 = time.perf_counter()
    results: dict[str, Any] = {}
    for name, rel, prefix in EXAMS:
        t0 = time.perf_counter()
        pr = subprocess.run(
            ["python3", str(ROOT / rel)],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            check=True,
        )
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        last = pr.stdout.strip().splitlines()[-1]
        assert last.startswith(prefix), f"{name}: unexpected marker line: {last}"
        payload = json.loads(last[len(prefix):])
        results[name] = {"elapsed_ms": elapsed_ms, "metrics": payload}

    caps_ok = check_capabilities()
    passport_ok = check_passport()
    total_ms = round((time.perf_counter() - t_all0) * 1000.0, 2)

    report = {
        "ok": True,
        "suite": "cross-platform-pillar4",
        "exams_passed": f"{len(results)}/{len(EXAMS)}",
        "total_ms": total_ms,
        "capabilities_audit": caps_ok,
        "passport_audit": passport_ok,
        "exams": results,
    }
    if args.json:
        print(json.dumps(report, indent=2, sort_keys=True))
    else:
        print("CROSS_PLATFORM_SUITE_PASS " + json.dumps(report, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
