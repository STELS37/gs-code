#!/usr/bin/env python3
"""Reproducible LLM & Multi-Language Arena Benchmark Harness (stdlib-only)."""

from __future__ import annotations

import argparse
import json
import math
import os
import pathlib
import resource
import shutil
import statistics
import subprocess
import tempfile
import time
from typing import Any

ROOT = pathlib.Path(__file__).resolve().parents[2]
ARENA_DIR = ROOT / "benchmarks" / "agentic-arena"
TASKS_TSV = ARENA_DIR / "tasks.tsv"
TASKS_V2_TSV = ARENA_DIR / "tasks-v2.tsv"
PARITY_TSV = ARENA_DIR / "arena_parity_bench.tsv"
GS_ARENA_ELF = ROOT / "integration" / "final-zero-legacy" / "gs_agentic_arena.elf"
API_KEY_VARS = ("OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY", "DEEPSEEK_API_KEY")


def load_tasks(path: pathlib.Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        p = line.split("\t")
        if len(p) >= 5:
            rows.append({"id": p[0], "domain": p[1], "a": int(p[2]), "b": int(p[3]), "expected": int(p[4])})
    return rows


def count_v2_tasks(path: pathlib.Path) -> int:
    if not path.is_file():
        return 0
    return sum(1 for ln in path.read_text(encoding="utf-8").splitlines() if ln.strip() and not ln.startswith("#"))


def run_timed(cmd: list[str], env: dict[str, str] | None = None) -> tuple[int, str, float]:
    t0 = time.perf_counter_ns()
    p = subprocess.run(cmd, env=env, capture_output=True, text=True, check=False)
    return p.returncode, p.stdout, (time.perf_counter_ns() - t0) / 1000.0


def measure_gs(iters: int) -> dict[str, Any]:
    if not GS_ARENA_ELF.is_file():
        return {"status": "MISSING_ELF", "elf": str(GS_ARENA_ELF)}
    rc, out, us_run = run_timed([str(GS_ARENA_ELF), "run-all", str(TASKS_TSV)], env={"PATH": ""})
    lats = sorted(run_timed([str(GS_ARENA_ELF), "bench", str(iters)], env={"PATH": ""})[2] for _ in range(5))
    gs_chars = sum(len(p.read_text(encoding="utf-8")) for p in sorted(ARENA_DIR.glob("[0-3][0-9]_*.gs")))
    rss_kb = 0
    if PARITY_TSV.is_file():
        for ln in PARITY_TSV.read_text(encoding="utf-8").splitlines()[1:]:
            cols = ln.split("\t")
            if len(cols) >= 12 and cols[11].isdigit():
                rss_kb = max(rss_kb, int(cols[11]))
    return {
        "status": "PASS" if rc == 0 else "FAIL",
        "runtime": "zero-libc-elf64",
        "tasks_passed_line": out.strip().splitlines()[-1] if out.strip() else "",
        "time_to_green_ms": round(us_run / 1000.0, 3),
        "bench_iters": iters,
        "p50_us": round(statistics.median(lats), 1),
        "p95_us": round(lats[min(len(lats) - 1, math.ceil(0.95 * len(lats)) - 1)], 1),
        "peak_rss_kb_measured_subprocess": rss_kb,
        "elf_bytes": GS_ARENA_ELF.stat().st_size,
        "source_bytes_30_tasks": gs_chars,
        "approx_source_tokens_heuristic": math.ceil(gs_chars / 4),
    }


PY_KERNEL = (
    "import json, sys\n"
    "def clamp(x, lo, hi): return lo if x < lo else (hi if x > hi else x)\n"
    "tasks, iters = json.loads(sys.argv[1]), int(sys.argv[2])\n"
    "acc = 0\n"
    "for _ in range(iters):\n"
    "    for t in tasks:\n"
    "        acc = (acc + clamp(t['a'], 0, 100000) + t['b']) & 0xFFFFFFFF\n"
    "print(acc)\n"
)

TS_KERNEL = (
    "const tasks: Array<{ a: number; b: number }> = JSON.parse(process.argv[2]);\n"
    "const iters: number = Number(process.argv[3]);\n"
    "function clamp(x: number, lo: number, hi: number): number { return x < lo ? lo : x > hi ? hi : x; }\n"
    "let acc = 0;\n"
    "for (let i = 0; i < iters; i++) {\n"
    "  for (let j = 0; j < tasks.length; j++) {\n"
    "    const t = tasks[j]; acc = (acc + clamp(t.a, 0, 100000) + t.b) >>> 0;\n"
    "  }\n"
    "}\n"
    "console.log(acc);\n"
)


def measure_subproc(name: str, runtime: str, ext: str, src: str, build_cmd, tasks: list[dict[str, Any]], iters: int) -> dict[str, Any]:
    with tempfile.TemporaryDirectory(prefix=f"gs-arena-{name}-") as td:
        fp = pathlib.Path(td) / f"kernel{ext}"
        fp.write_text(src, encoding="utf-8")
        cmd = build_cmd(fp, json.dumps(tasks), str(iters))
        t0 = time.perf_counter_ns()
        rc, out, us0 = run_timed(cmd)
        ttg_ms = (time.perf_counter_ns() - t0) / 1e6
        if rc != 0:
            return {"status": "FAIL", "runtime": runtime, "rc": rc}
        lats = sorted([us0, *(run_timed(cmd)[2] for _ in range(4))])
        rp = subprocess.run(
            ["python3", "-c", "import resource,subprocess,sys;subprocess.run(sys.argv[1:],capture_output=True);print(resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss)", *cmd],
            capture_output=True, text=True, check=False,
        )
        rss_kb = int(rp.stdout.strip()) if rp.returncode == 0 and rp.stdout.strip().isdigit() else 0
        return {
            "status": "PASS",
            "runtime": runtime,
            "result_checksum": out.strip(),
            "time_to_green_ms": round(ttg_ms, 3),
            "bench_iters": iters,
            "p50_us": round(statistics.median(lats), 1),
            "p95_us": round(lats[min(len(lats) - 1, math.ceil(0.95 * len(lats)) - 1)], 1),
            "peak_rss_kb": rss_kb,
            "source_bytes": len(src.encode("utf-8")),
            "approx_source_tokens_heuristic": math.ceil(len(src) / 4),
        }


def probe_rust() -> dict[str, Any]:
    rustc = shutil.which("rustc")
    if not rustc:
        return {"status": "SKIPPED_NOT_INSTALLED", "runtime": "rustc"}
    p = subprocess.run([rustc, "--version"], capture_output=True, text=True, check=False)
    if p.returncode != 0:
        msg = (p.stderr or p.stdout).strip().splitlines()
        return {"status": "SKIPPED_NO_DEFAULT_TOOLCHAIN", "runtime": "rustc", "detail": msg[0] if msg else "no default toolchain"}
    return {"status": "AVAILABLE", "runtime": p.stdout.strip()}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--iters", type=int, default=1000)
    ap.add_argument("--out-json", type=pathlib.Path, default=ARENA_DIR / "llm_arena_baseline.json")
    ap.add_argument("--out-tsv", type=pathlib.Path, default=ARENA_DIR / "llm_arena_baseline.tsv")
    args = ap.parse_args()

    tasks = load_tasks(TASKS_TSV)
    v2_count = count_v2_tasks(TASKS_V2_TSV)
    gs_res = measure_gs(args.iters)
    py_ver = subprocess.run(["python3", "--version"], capture_output=True, text=True, check=False).stdout.strip()
    py_res = measure_subproc("python3", py_ver, ".py", PY_KERNEL, lambda p, j, n: ["python3", str(p), j, n], tasks, args.iters)
    node_bin = shutil.which("node")
    if node_bin:
        nv = subprocess.run([node_bin, "--version"], capture_output=True, text=True, check=False).stdout.strip()
        ts_res = measure_subproc("typescript", f"node {nv} (native strip-types)", ".ts", TS_KERNEL, lambda p, j, n: [node_bin, str(p), j, n], tasks, args.iters)
    else:
        ts_res = {"status": "SKIPPED_NO_NODE", "runtime": "node"}
    rust_res = probe_rust()
    keys = [k for k in API_KEY_VARS if os.environ.get(k)]
    llm = {
        "llm_mode": "READY" if keys else "UNCONFIGURED_NO_API_KEY",
        "api_keys_present": keys,
        "first_try_pass_rate": None,
        "total_tokens_including_retries": None,
        "mean_retries_to_green": None,
        "note": "API key(s) present." if keys else "No external LLM API keys detected; live API scores intentionally left null (no fabrication).",
    }
    report = {
        "schema": "gs-llm-arena-baseline-v1",
        "baseline_tasks_count": len(tasks),
        "extended_tasks_v2_count": v2_count,
        "bench_iters": args.iters,
        "token_metric_note": "approx_source_tokens_heuristic = ceil(chars/4); NOT an external LLM billing count",
        "llm_evaluation": llm,
        "languages": {"gs": gs_res, "python": py_res, "typescript": ts_res, "rust": rust_res},
    }
    args.out_json.write_text(json.dumps(report, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    lines = ["lang\tstatus\truntime\ttime_to_green_ms\tp50_us\tp95_us\tpeak_rss_kb\tapprox_src_tokens\tllm_first_try_pass\tllm_total_tokens"]
    for lang, info in (("gs", gs_res), ("python", py_res), ("typescript", ts_res), ("rust", rust_res)):
        lines.append("\t".join(str(x) for x in (lang, info.get("status", ""), info.get("runtime", ""), info.get("time_to_green_ms", ""), info.get("p50_us", ""), info.get("p95_us", ""), info.get("peak_rss_kb", info.get("peak_rss_kb_measured_subprocess", "")), info.get("approx_source_tokens_heuristic", ""), "", "")))
    args.out_tsv.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"LLM_ARENA_BASELINE=OK tasks={len(tasks)} v2={v2_count} llm_mode={llm['llm_mode']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
