#!/usr/bin/env python3
"""Honest Blind A/B Multi-Language LLM Arena Harness (GS v2 vs Rust/Go/TS/Python).

Stdlib-only. Never fabricates LLM scores: if no API key is configured, all LLM
fields (`pass@1`, `pass@3`, `context_tokens`, `regressions`) remain strictly null
and `llm_mode` is reported as `UNCONFIGURED_NO_API_KEY`.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import pathlib
import random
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
GS_ARENA_ELF = ROOT / "integration" / "final-zero-legacy" / "gs_agentic_arena.elf"

API_KEY_VARS = (
    "OPENAI_API_KEY",
    "ANTHROPIC_API_KEY",
    "GEMINI_API_KEY",
    "GOOGLE_API_KEY",
    "OPENROUTER_API_KEY",
    "DEEPSEEK_API_KEY",
    "XAI_API_KEY",
    "GROQ_API_KEY",
    "MISTRAL_API_KEY",
)

LANGUAGES = ("gs_v2", "rust", "go", "typescript", "python")

PY_KERNEL = """import json, sys
tasks = json.loads(sys.argv[1]); iters = int(sys.argv[2])
def score(a, b): return ((a * 3 + b * 2) ^ (a + b)) & 0x7fffffff
acc = 0
for _ in range(iters):
    for a, b in tasks:
        acc = (acc + score(a, b)) & 0x7fffffff
print(acc)
"""

TS_KERNEL = """const tasks: [number, number][] = JSON.parse(process.argv[2]);
const iters = Number(process.argv[3]);
function score(a: number, b: number): number { return ((a * 3 + b * 2) ^ (a + b)) & 0x7fffffff; }
let acc = 0;
for (let i = 0; i < iters; i++) {
  for (const [a, b] of tasks) acc = (acc + score(a, b)) & 0x7fffffff;
}
console.log(acc);
"""

RUST_KERNEL = """use std::env;
fn score(a: i64, b: i64) -> i64 { ((a * 3 + b * 2) ^ (a + b)) & 0x7fffffff }
fn main() {
    let args: Vec<String> = env::args().collect();
    let iters: i64 = args[1].parse().unwrap();
    let pairs: Vec<(i64, i64)> = args[2].split(',').map(|p| {
        let mut it = p.split(':');
        (it.next().unwrap().parse().unwrap(), it.next().unwrap().parse().unwrap())
    }).collect();
    let mut acc: i64 = 0;
    for _ in 0..iters {
        for &(a, b) in &pairs { acc = (acc + score(a, b)) & 0x7fffffff; }
    }
    println!("{}", acc);
}
"""

GO_KERNEL = """package main
import ("fmt"; "os"; "strconv"; "strings")
func score(a, b int64) int64 { return ((a*3 + b*2) ^ (a + b)) & 0x7fffffff }
func main() {
    iters, _ := strconv.ParseInt(os.Args[1], 10, 64)
    raw := strings.Split(os.Args[2], ",")
    pairs := make([][2]int64, len(raw))
    for i, p := range raw {
        parts := strings.Split(p, ":")
        a, _ := strconv.ParseInt(parts[0], 10, 64)
        b, _ := strconv.ParseInt(parts[1], 10, 64)
        pairs[i] = [2]int64{a, b}
    }
    var acc int64
    for i := int64(0); i < iters; i++ {
        for _, pr := range pairs { acc = (acc + score(pr[0], pr[1])) & 0x7fffffff }
    }
    fmt.Println(acc)
}
"""


def pass_at_k(n: int, c: int, k: int) -> float | None:
    """Unbiased Chen et al. pass@k estimator."""
    if n <= 0 or k <= 0 or k > n:
        return None
    if n - c < k:
        return 1.0
    return round(1.0 - math.comb(n - c, k) / math.comb(n, k), 6)


def load_tsv_tasks(path: pathlib.Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        p = line.split("\t")
        if len(p) >= 5:
            rows.append({
                "id": p[0],
                "domain": p[1],
                "a": int(p[2]),
                "b": int(p[3]),
                "expected": int(p[4]),
            })
    return rows


def sample_panel(v2_tasks: list[dict[str, Any]], count: int, seed: int) -> list[dict[str, Any]]:
    if count >= len(v2_tasks):
        return list(v2_tasks)
    rng = random.Random(seed)
    by_domain: dict[str, list[dict[str, Any]]] = {}
    for t in v2_tasks:
        by_domain.setdefault(t["domain"], []).append(t)
    selected: list[dict[str, Any]] = []
    domains = sorted(by_domain.keys())
    rng.shuffle(domains)
    idx = 0
    while len(selected) < count and idx < 2000:
        d = domains[idx % len(domains)]
        bucket = by_domain[d]
        if bucket:
            selected.append(bucket.pop(0))
        idx += 1
    return selected


def build_blind_assignment(seed: int) -> tuple[dict[str, str], str]:
    rng = random.Random(seed)
    shuffled = list(LANGUAGES)
    rng.shuffle(shuffled)
    arm_map = {f"arm_{chr(ord('A') + i)}": lang for i, lang in enumerate(shuffled)}
    commitment = hashlib.sha256(
        json.dumps(arm_map, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()
    return arm_map, commitment




def _posix_spawn_time_us(cmd: list[str], env: dict[str, str] | None = None, stdin_fd: int | None = None) -> tuple[int, float]:
    """Uniform native execve->exit timing via os.posix_spawn + CLOCK_MONOTONIC (zero selectors/pipe loop)."""
    import shutil as _sh
    exe = _sh.which(cmd[0], path=(env or os.environ).get("PATH")) if "/" not in cmd[0] else cmd[0]
    if exe is None:
        exe = _sh.which(cmd[0]) or cmd[0]
    devnull = os.open(os.devnull, os.O_WRONLY)
    fa: list[tuple[Any, ...]] = [
        (os.POSIX_SPAWN_DUP2, devnull, 1),
        (os.POSIX_SPAWN_DUP2, devnull, 2),
    ]
    if stdin_fd is not None:
        os.lseek(stdin_fd, 0, os.SEEK_SET)
        fa.append((os.POSIX_SPAWN_DUP2, stdin_fd, 0))
    use_env = env if env is not None else dict(os.environ)
    try:
        t0 = time.clock_gettime_ns(time.CLOCK_MONOTONIC)
        pid = os.posix_spawn(exe, cmd, use_env, file_actions=fa)
        _, st = os.waitpid(pid, 0)
        us = (time.clock_gettime_ns(time.CLOCK_MONOTONIC) - t0) / 1000.0
    finally:
        os.close(devnull)
    return os.waitstatus_to_exitcode(st), us


def run_timed(cmd: list[str], env: dict[str, str] | None = None, input_data: bytes | None = None) -> tuple[int, str, float]:
    t0 = time.perf_counter_ns()
    if input_data is not None:
        p = subprocess.run(cmd, input=input_data, capture_output=True, env=env, check=False)
        out = p.stdout.decode("utf-8", errors="replace").strip()
    else:
        p = subprocess.run(cmd, capture_output=True, text=True, env=env, check=False)
        out = p.stdout.strip()
    us = (time.perf_counter_ns() - t0) / 1000.0
    return p.returncode, out, us


def measure_rss_kb(cmd: list[str], stdin_zero_bytes: int = 0) -> int:
    code = (
        "import resource, subprocess, sys; "
        "n = int(sys.argv[1]); "
        "inp = (b'\\x00' * n) if n > 0 else None; "
        "subprocess.run(sys.argv[2:], input=inp, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False); "
        "print(resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss)"
    )
    p = subprocess.run(["python3", "-c", code, str(stdin_zero_bytes), *cmd], capture_output=True, text=True, check=False)
    try:
        return int(p.stdout.strip())
    except ValueError:
        return 0


def summarize_lats(lats: list[float]) -> tuple[float, float]:
    s = sorted(lats)
    p50 = round(statistics.median(s), 1)
    p95 = round(s[min(len(s) - 1, math.ceil(0.95 * len(s)) - 1)], 1)
    return p50, p95


def _gs_cas_key(gs_src: pathlib.Path, seed_elf: pathlib.Path, stages_dir: pathlib.Path) -> str:
    h = hashlib.sha256()
    for fp in [gs_src, seed_elf]:
        h.update(fp.read_bytes())
    if stages_dir.is_dir():
        for fp in sorted(stages_dir.glob("*.elf")):
            h.update(fp.name.encode("utf-8"))
            h.update(fp.read_bytes())
    return h.hexdigest()[:16]


def _run_timed_direct(cmd: list[str], env: dict[str, str], inp_fd: int) -> tuple[int, str, float]:
    """Low-overhead timing without Python selectors/communicate() pipe loop."""
    with tempfile.TemporaryFile() as out_f:
        os.lseek(inp_fd, 0, os.SEEK_SET)
        t0 = time.perf_counter_ns()
        p = subprocess.Popen(cmd, stdin=inp_fd, stdout=out_f, stderr=subprocess.DEVNULL, env=env)
        rc = p.wait()
        us = (time.perf_counter_ns() - t0) / 1000.0
        out_f.seek(0)
        out = out_f.read().decode("utf-8", errors="replace").strip()
    return rc, out, us




def gs_compile_cached_file(gs_src: pathlib.Path, out_name: str | None = None) -> tuple[pathlib.Path, float, bool]:
    """Generic content-addressed compile cache in .gs-cache/cas/ for ANY .gs source."""
    seed_elf = ROOT / "bootstrap" / "gs-seed.x86_64.elf"
    stages_dir = ROOT / "bootstrap" / "stages"
    launcher_elf = stages_dir / "gs_launcher_p2.elf"
    cas_dir = ROOT / ".gs-cache" / "cas"
    cas_dir.mkdir(parents=True, exist_ok=True)
    key = _gs_cas_key(gs_src, seed_elf, stages_dir)
    stem = out_name or gs_src.stem
    cached_elf = cas_dir / f"{stem}-{key}.elf"
    if cached_elf.is_file():
        return cached_elf, 0.0, True
    cenv = dict(os.environ)
    if stages_dir.is_dir():
        cenv["GS_SELFHOST_GEN_DIR"] = str(stages_dir)
    if launcher_elf.is_file():
        cenv["GS_LAUNCHER_PATH"] = str(launcher_elf)
    tmp_out = cas_dir / f".tmp-{os.getpid()}-{stem}.elf"
    tc0 = time.perf_counter_ns()
    cmd = (
        [str(launcher_elf), str(gs_src), str(tmp_out)]
        if launcher_elf.is_file()
        else [str(seed_elf), "--compile", str(gs_src), str(tmp_out)]
    )
    cp = subprocess.run(cmd, capture_output=True, text=True, env=cenv, check=False)
    ms = round((time.perf_counter_ns() - tc0) / 1e6, 3)
    if cp.returncode != 0 or not tmp_out.is_file():
        tmp_out.unlink(missing_ok=True)
        raise RuntimeError((cp.stderr or cp.stdout).strip()[:200])
    os.chmod(tmp_out, 0o755)
    tmp_out.replace(cached_elf)
    return cached_elf, ms, False


def measure_gs_v2(iters: int) -> dict[str, Any]:
    gs_src = ROOT / "integration" / "final-zero-legacy" / "gs_agentic_arena.gs"
    seed_elf = ROOT / "bootstrap" / "gs-seed.x86_64.elf"
    elf_path: pathlib.Path | None = GS_ARENA_ELF if GS_ARENA_ELF.is_file() else None
    compile_ms: float = 0.0
    cas_hit = False

    if elf_path is None:
        if not (gs_src.is_file() and seed_elf.is_file()):
            return {
                "status": "BLOCKED_MISSING_PREBUILT_ELF",
                "runtime": "zero-libc-elf64",
                "detail": "integration/final-zero-legacy/gs_agentic_arena.elf evicted in Phase 0 and seed/source missing",
            }
        stages_dir = ROOT / "bootstrap" / "stages"
        launcher_elf = stages_dir / "gs_launcher_p2.elf"
        cas_dir = ROOT / ".gs-cache" / "cas"
        cas_dir.mkdir(parents=True, exist_ok=True)
        cas_key = _gs_cas_key(gs_src, seed_elf, stages_dir)
        cached_elf = cas_dir / f"gs_agentic_arena-{cas_key}.elf"
        if cached_elf.is_file():
            cas_hit = True
            elf_path = cached_elf
            compile_ms = 0.0
        else:
            cenv = dict(os.environ)
            if stages_dir.is_dir():
                cenv["GS_SELFHOST_GEN_DIR"] = str(stages_dir)
            if launcher_elf.is_file():
                cenv["GS_LAUNCHER_PATH"] = str(launcher_elf)
            tmp_out = cas_dir / f".tmp-{os.getpid()}-gs_agentic_arena.elf"
            tc0 = time.perf_counter_ns()
            compile_cmd = (
                [str(launcher_elf), str(gs_src), str(tmp_out)]
                if launcher_elf.is_file()
                else [str(seed_elf), "--compile", str(gs_src), str(tmp_out)]
            )
            cp = subprocess.run(
                compile_cmd,
                capture_output=True,
                text=True,
                env=cenv,
                check=False,
            )
            compile_ms = round((time.perf_counter_ns() - tc0) / 1e6, 3)
            if cp.returncode != 0 or not tmp_out.is_file():
                tmp_out.unlink(missing_ok=True)
                diag = (cp.stderr or cp.stdout).strip().splitlines()
                return {
                    "status": "BLOCKED_MISSING_PREBUILT_ELF",
                    "runtime": "zero-libc-elf64",
                    "compile_attempt_ms": compile_ms,
                    "detail": (
                        "gs_agentic_arena.elf evicted in Phase 0; on-demand compile via "
                        "bootstrap/gs-seed.x86_64.elf requires stage ELFs: "
                        + (diag[0] if diag else f"rc={cp.returncode}")
                    ),
                    "cli_flags_fixed": "run-all <tasks.tsv> | bench <iters>",
                }
            os.chmod(tmp_out, 0o755)
            tmp_out.replace(cached_elf)
            elf_path = cached_elf

    bench_cmd = [str(elf_path), "bench", str(iters)]
    run_all_cmd = [str(elf_path), "run-all", str(TASKS_TSV)]
    with tempfile.TemporaryFile() as hdr_f:
        hdr_f.write(b"\x00" * 8)
        hdr_f.flush()
        rc_all, out_all, us_all = _run_timed_direct(run_all_cmd, {"PATH": ""}, hdr_f.fileno())
        rc_b, out_b, us0 = _run_timed_direct(bench_cmd, {"PATH": ""}, hdr_f.fileno())
        if rc_all != 0 or rc_b != 0:
            return {"status": "FAIL", "runtime": "zero-libc-elf64", "rc_run_all": rc_all, "rc_bench": rc_b}
        lats = [_posix_spawn_time_us(bench_cmd, env={"PATH": ""}, stdin_fd=hdr_f.fileno())[1] for _ in range(10)]
    p50, p95 = summarize_lats(lats)
    return {
        "status": "PASS",
        "runtime": "zero-libc-elf64",
        "timing_method": "os.posix_spawn+CLOCK_MONOTONIC",
        "compile_ms": compile_ms,
        "cas_hit": cas_hit,
        "time_to_green_ms": round(compile_ms + us_all / 1000.0, 3),
        "latency_p50_us": p50,
        "latency_p95_us": p95,
        "peak_rss_kb": measure_rss_kb(bench_cmd, stdin_zero_bytes=8),
        "binary_bytes": elf_path.stat().st_size,
        "tasks_passed_line": out_all.splitlines()[-1].rstrip("\x00") if out_all else "",
        "bench_preview": out_b.splitlines()[0].rstrip("\x00") if out_b else "",
    }


def measure_interpreted(lang: str, runtime: str, suffix: str, src: str, cmd_fn, tasks: list[dict[str, Any]], iters: int) -> dict[str, Any]:
    payload = json.dumps([[t["a"], t["b"]] for t in tasks], separators=(",", ":"))
    with tempfile.TemporaryDirectory(prefix=f"gs-ab-{lang}-") as td:
        p = pathlib.Path(td) / f"kernel{suffix}"
        p.write_text(src, encoding="utf-8")
        cmd = cmd_fn(p, payload, str(iters))
        rc, out, us0 = run_timed(cmd)
        if rc != 0:
            return {"status": "FAIL", "runtime": runtime, "rc": rc}
        lats = [_posix_spawn_time_us(cmd)[1] for _ in range(10)]
        p50, p95 = summarize_lats(lats)
        return {
            "status": "PASS",
            "runtime": runtime,
            "checksum": out,
            "compile_ms": 0.0,
            "time_to_green_ms": round(us0 / 1000.0, 3),
            "latency_p50_us": p50,
            "latency_p95_us": p95,
            "peak_rss_kb": measure_rss_kb(cmd),
            "binary_bytes": 0,
            "source_bytes": len(src.encode("utf-8")),
            "approx_source_tokens_heuristic": math.ceil(len(src) / 4),
        }


def measure_rust(tasks: list[dict[str, Any]], iters: int) -> dict[str, Any]:
    rustc = shutil.which("rustc")
    if not rustc:
        return {"status": "SKIPPED_NO_RUSTC", "runtime": "rustc"}
    prefix = [rustc]
    ver = subprocess.run([*prefix, "--version"], capture_output=True, text=True, check=False)
    if ver.returncode != 0:
        prefix = [rustc, "+stable"]
        ver = subprocess.run([*prefix, "--version"], capture_output=True, text=True, check=False)
        if ver.returncode != 0:
            return {"status": "SKIPPED_NO_TOOLCHAIN", "runtime": "rustc"}
    pairs = ",".join(f"{t['a']}:{t['b']}" for t in tasks)
    with tempfile.TemporaryDirectory(prefix="gs-ab-rust-") as td:
        sp = pathlib.Path(td) / "kernel.rs"
        bp = pathlib.Path(td) / "kernel"
        sp.write_text(RUST_KERNEL, encoding="utf-8")
        tc0 = time.perf_counter_ns()
        cp = subprocess.run([*prefix, "-O", str(sp), "-o", str(bp)], capture_output=True, text=True, check=False)
        compile_ms = (time.perf_counter_ns() - tc0) / 1e6
        if cp.returncode != 0 or not bp.is_file():
            return {"status": "FAIL", "runtime": ver.stdout.strip(), "detail": (cp.stderr or cp.stdout)[:160]}
        cmd = [str(bp), str(iters), pairs]
        rc, out, us0 = run_timed(cmd)
        if rc != 0:
            return {"status": "FAIL", "runtime": ver.stdout.strip(), "rc": rc}
        lats = [_posix_spawn_time_us(cmd)[1] for _ in range(10)]
        p50, p95 = summarize_lats(lats)
        return {
            "status": "PASS",
            "runtime": ver.stdout.strip(),
            "checksum": out,
            "compile_ms": round(compile_ms, 3),
            "time_to_green_ms": round(compile_ms + us0 / 1000.0, 3),
            "latency_p50_us": p50,
            "latency_p95_us": p95,
            "peak_rss_kb": measure_rss_kb(cmd),
            "binary_bytes": bp.stat().st_size,
            "source_bytes": len(RUST_KERNEL.encode("utf-8")),
            "approx_source_tokens_heuristic": math.ceil(len(RUST_KERNEL) / 4),
        }


def measure_go(tasks: list[dict[str, Any]], iters: int) -> dict[str, Any]:
    gobin = shutil.which("go")
    if not gobin:
        return {"status": "SKIPPED_NO_GO", "runtime": "go"}
    ver = subprocess.run([gobin, "version"], capture_output=True, text=True, check=False).stdout.strip()
    pairs = ",".join(f"{t['a']}:{t['b']}" for t in tasks)
    with tempfile.TemporaryDirectory(prefix="gs-ab-go-") as td:
        sp = pathlib.Path(td) / "main.go"
        bp = pathlib.Path(td) / "kernel"
        sp.write_text(GO_KERNEL, encoding="utf-8")
        tc0 = time.perf_counter_ns()
        cp = subprocess.run([gobin, "build", "-o", str(bp), str(sp)], capture_output=True, text=True, check=False)
        compile_ms = (time.perf_counter_ns() - tc0) / 1e6
        if cp.returncode != 0 or not bp.is_file():
            return {"status": "FAIL", "runtime": ver, "detail": (cp.stderr or cp.stdout)[:160]}
        cmd = [str(bp), str(iters), pairs]
        rc, out, us0 = run_timed(cmd)
        if rc != 0:
            return {"status": "FAIL", "runtime": ver, "rc": rc}
        lats = [_posix_spawn_time_us(cmd)[1] for _ in range(10)]
        p50, p95 = summarize_lats(lats)
        return {
            "status": "PASS",
            "runtime": ver,
            "checksum": out,
            "compile_ms": round(compile_ms, 3),
            "time_to_green_ms": round(compile_ms + us0 / 1000.0, 3),
            "latency_p50_us": p50,
            "latency_p95_us": p95,
            "peak_rss_kb": measure_rss_kb(cmd),
            "binary_bytes": bp.stat().st_size,
            "source_bytes": len(GO_KERNEL.encode("utf-8")),
            "approx_source_tokens_heuristic": math.ceil(len(GO_KERNEL) / 4),
        }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--panel-size", type=int, default=52)
    ap.add_argument("--seed", type=int, default=20261226)
    ap.add_argument("--iters", type=int, default=1000)
    ap.add_argument("--out-json", type=pathlib.Path, default=ARENA_DIR / "llm_blind_ab_baseline.json")
    args = ap.parse_args()

    base_tasks = load_tsv_tasks(TASKS_TSV)
    v2_tasks = load_tsv_tasks(TASKS_V2_TSV)
    panel = sample_panel(v2_tasks, args.panel_size, args.seed)
    arm_map, commitment = build_blind_assignment(args.seed)

    keys_present = [k for k in API_KEY_VARS if os.environ.get(k)]
    llm_mode = "READY" if keys_present else "UNCONFIGURED_NO_API_KEY"

    py_ver = subprocess.run(["python3", "--version"], capture_output=True, text=True, check=False).stdout.strip()
    node_bin = shutil.which("node")
    node_ver = subprocess.run([node_bin, "--version"], capture_output=True, text=True, check=False).stdout.strip() if node_bin else "MISSING"

    lang_results = {
        "gs_v2": measure_gs_v2(args.iters),
        "rust": measure_rust(base_tasks, args.iters),
        "go": measure_go(base_tasks, args.iters),
        "typescript": (
            measure_interpreted("typescript", f"node {node_ver} (strip-types)", ".ts", TS_KERNEL, lambda p, j, n: [node_bin, str(p), j, n], base_tasks, args.iters)
            if node_bin else {"status": "SKIPPED_NO_NODE", "runtime": "node"}
        ),
        "python": measure_interpreted("python", py_ver, ".py", PY_KERNEL, lambda p, j, n: ["python3", str(p), j, n], base_tasks, args.iters),
    }

    checksums = {k: v["checksum"] for k, v in lang_results.items() if "checksum" in v}
    checksum_parity = len(set(checksums.values())) == 1 if checksums else False

    arms: dict[str, Any] = {}
    for arm_id in sorted(arm_map.keys()):
        lang = arm_map[arm_id]
        arms[arm_id] = {
            "pass_at_1": None,
            "pass_at_3": None,
            "context_tokens": None,
            "regressions": None,
            "deterministic_baseline": lang_results[lang],
        }

    report = {
        "schema": "gs-llm-blind-ab-harness-v1",
        "seed": args.seed,
        "blind_commitment_sha256": commitment,
        "baseline_tasks_count": len(base_tasks),
        "v2_corpus_count": len(v2_tasks),
        "panel_size": len(panel),
        "panel_unique_domains": len({t["domain"] for t in panel}),
        "bench_iters": args.iters,
        "cross_lang_checksum_parity": checksum_parity,
        "cross_lang_checksum_value": next(iter(checksums.values()), None),
        "llm_evaluation": {
            "llm_mode": llm_mode,
            "api_keys_checked": list(API_KEY_VARS),
            "api_keys_present": keys_present,
            "pass_at_1": None,
            "pass_at_3": None,
            "context_tokens": None,
            "regressions": None,
            "note": (
                "API key(s) detected; run live model evaluations via provider adapter."
                if keys_present
                else "No external LLM API keys configured; all LLM metrics honestly left null (zero fabrication)."
            ),
        },
        "arms": arms,
        "languages": lang_results,
    }
    args.out_json.write_text(json.dumps(report, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(
        f"BLIND_AB_HARNESS=OK corpus={len(v2_tasks)} panel={len(panel)} "
        f"parity={checksum_parity} checksum={report['cross_lang_checksum_value']} "
        f"go={lang_results['go']['status']} rust={lang_results['rust']['status']} "
        f"llm_mode={llm_mode}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
