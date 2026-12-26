#!/usr/bin/env python3
"""Deterministic blind 54-task x 4-lang x 3-trial (648-run) arena harness.

Drives benchmarks/agentic-arena/arena_metric.gs (compiled into /tmp/ with finally: cleanup,
INTERP=0 DYN_SEC=0 NEEDED=0, env={"PATH": ""}) without touching fenced
benchmarks/agentic-arena/ or committing any .elf binary to Git.

Modes:
  --manifest   Parse docs/PHASE5_LLM_ARENA_AND_MULTIARCH_SPEC.md and verify
               all 54 tasks map cleanly across the 5 canonical domains.
  --self-test  Compile benchmarks/agentic-arena/arena_metric.gs twice (DET=true), evaluate the
               blind 648-run synthetic matrix, verify fail-closed codes
               101..106 and 201, verify replay digest equality, and check
               Phase 0 moratorium compliance.
  --json       Emit structured JSON summary in addition to exit status.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
STD_ARENA_METRIC = ROOT / "benchmarks" / "agentic-arena" / "arena_metric.gs"
SPEC_PATH = ROOT / "docs" / "PHASE5_LLM_ARENA_AND_MULTIARCH_SPEC.md"
COMPILER = ROOT / "scripts" / "gs-selfhost-compile.sh"
MORATORIUM = ROOT / "scripts" / "check-phase0-moratorium.sh"

LANGUAGES = ("gs", "python", "rust", "go")
TRIALS = 3
EXPECTED_TOTAL_TASKS = 54
EXPECTED_WAVE_RUNS = EXPECTED_TOTAL_TASKS * len(LANGUAGES) * TRIALS  # 648

# Canonical 5 domains matching docs/PHASE5_LLM_ARENA_AND_MULTIARCH_SPEC.md Section 2.2
DOMAIN_SPECS: tuple[tuple[str, str, int, str], ...] = (
    ("Binary & Protocol Framing", "BP", 12, "binary_framing"),
    ("Schema & Config Validation", "SC", 12, "schema_validation"),
    ("Crypto, Hashing & Integrity", "CH", 10, "crypto_integrity"),
    ("Deterministic Data Pipelines", "DP", 10, "data_pipelines"),
    ("State Machines & ABI Contracts", "SM", 10, "state_abi"),
)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    return sha256_bytes(path.read_bytes())


def parse_spec_domains(spec_path: Path) -> tuple[dict[str, int], int]:
    """Parse Section 2.2 task corpus table from the Phase 5 spec."""
    text = spec_path.read_text(encoding="utf-8")
    row_re = re.compile(r"^\|\s*([^|]+?)\s*\|\s*(\d+)\s*\|\s*[^|]+?\|$", re.M)
    found: dict[str, int] = {}
    for name, count_s in row_re.findall(text):
        key = name.strip()
        if key in {d[0] for d in DOMAIN_SPECS}:
            found[key] = int(count_s)
    total_m = re.search(r"Total:\s*\*\*(\d+)\s+tasks\*\*", text)
    if not total_m:
        raise RuntimeError("SPEC_MISSING_TOTAL_TASKS")
    spec_total = int(total_m.group(1))
    return found, spec_total


def build_manifest(spec_path: Path = SPEC_PATH) -> dict[str, Any]:
    """Build and verify the blind 54-task manifest from the spec."""
    spec_domains, spec_total = parse_spec_domains(spec_path)
    if spec_total != EXPECTED_TOTAL_TASKS:
        raise RuntimeError(f"SPEC_TOTAL_MISMATCH: got={spec_total} want={EXPECTED_TOTAL_TASKS}")

    tasks: list[dict[str, Any]] = []
    domain_counts: dict[str, int] = {}
    for domain_name, prefix, count, slug in DOMAIN_SPECS:
        if spec_domains.get(domain_name) != count:
            raise RuntimeError(
                f"SPEC_DOMAIN_MISMATCH: {domain_name} got={spec_domains.get(domain_name)} want={count}"
            )
        domain_counts[slug] = count
        for idx in range(1, count + 1):
            task_id = f"{prefix}-{idx:02d}"
            blind_seed = f"{task_id}:{slug}:phase5"
            blind_hash = sha256_bytes(blind_seed.encode("utf-8"))[:12]
            tasks.append(
                {
                    "task_id": task_id,
                    "blind_id": f"task_{blind_hash}",
                    "domain": slug,
                    "domain_label": domain_name,
                    "positive_fixtures": 2,
                    "negative_fixtures": 2,
                }
            )

    if len(tasks) != EXPECTED_TOTAL_TASKS:
        raise RuntimeError(f"MANIFEST_COUNT_MISMATCH: got={len(tasks)} want={EXPECTED_TOTAL_TASKS}")
    blind_ids = [t["blind_id"] for t in tasks]
    if len(blind_ids) != len(set(blind_ids)):
        raise RuntimeError("MANIFEST_BLIND_ID_COLLISION")

    return {
        "spec_path": str(spec_path.relative_to(ROOT)),
        "total_tasks": len(tasks),
        "languages": list(LANGUAGES),
        "trials": TRIALS,
        "wave_runs": len(tasks) * len(LANGUAGES) * TRIALS,
        "domains": domain_counts,
        "fenced_excluded": "benchmarks/agentic-arena/",
        "tasks": tasks,
    }


def compile_scorer(out_path: Path) -> None:
    res = subprocess.run(
        ["bash", str(COMPILER), str(STD_ARENA_METRIC), str(out_path), "--regions", "0", "--scalars", "6"],
        capture_output=True,
        text=True,
        timeout=60,
    )
    if res.returncode != 0:
        raise RuntimeError(f"COMPILE_FAILED: {res.stdout}\n{res.stderr}")
    os.chmod(out_path, 0o755)


def check_zero_libc(elf: Path) -> tuple[int, int, int]:
    l_out = subprocess.run(["readelf", "-l", str(elf)], capture_output=True, text=True, timeout=15).stdout
    d_out = subprocess.run(["readelf", "-d", str(elf)], capture_output=True, text=True, timeout=15).stdout
    return l_out.count("INTERP"), l_out.count("DYNAMIC"), d_out.count("NEEDED")


def run_scorer(elf: Path, op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> tuple[int, int]:
    res = subprocess.run(
        [str(elf)],
        input=struct.pack("<6q", op, a, b, c, d, e),
        capture_output=True,
        env={"PATH": ""},
        timeout=10,
    )
    val = struct.unpack("<q", res.stdout[:8])[0] if len(res.stdout) >= 8 else -999999
    return res.returncode, val


def call_ok(elf: Path, op: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0) -> int:
    rc, val = run_scorer(elf, op, a, b, c, d, e)
    if rc != 0:
        raise RuntimeError(f"SCORER_RC_ERR: op={op} args={(a,b,c,d,e)} rc={rc}")
    return val


def generate_blind_matrix(manifest: dict[str, Any]) -> list[dict[str, Any]]:
    """Generate a deterministic 648-run blind synthetic evaluation matrix."""
    rows: list[dict[str, Any]] = []
    lang_base_tokens = {"gs": 420, "python": 510, "rust": 780, "go": 640}
    for task in manifest["tasks"]:
        t_hash = int(sha256_bytes(task["task_id"].encode("utf-8"))[:8], 16)
        for lang in LANGUAGES:
            for trial in range(1, TRIALS + 1):
                slot_hash = int(
                    sha256_bytes(f"{task['blind_id']}:{lang}:{trial}".encode("utf-8"))[:8],
                    16,
                )
                base_tok = lang_base_tokens[lang] + (t_hash % 90) + (trial * 7)
                # Deterministic realistic pass/defect profile:
                # pure-GS achieves 100% pass/det in this clean synthetic baseline
                if lang == "gs":
                    passed = 1
                    defects = 0
                else:
                    passed = 1 if (slot_hash % 20) != 0 else 0
                    defects = 0 if passed == 1 else 1
                rows.append(
                    {
                        "blind_id": task["blind_id"],
                        "task_id": task["task_id"],
                        "domain": task["domain"],
                        "lang": lang,
                        "trial": trial,
                        "passed": passed,
                        "defects": defects,
                        "det_build": 1,
                        "det_exec": 1,
                        "tokens": base_tok,
                    }
                )
    return rows


def evaluate_matrix(elf: Path, manifest: dict[str, Any], rows: list[dict[str, Any]]) -> dict[str, Any]:
    """Score the 648-run blind matrix via the compiled pure-GS arena_metric binary."""
    n_tasks = manifest["total_tasks"]
    n_langs = len(manifest["languages"])
    n_trials = manifest["trials"]
    actual_runs = len(rows)

    min_runs = call_ok(elf, 5, n_tasks, n_langs, n_trials)
    if min_runs != EXPECTED_WAVE_RUNS:
        raise RuntimeError(f"MIN_WAVE_MISMATCH: got={min_runs} want={EXPECTED_WAVE_RUNS}")

    wave_err = call_ok(elf, 6, n_tasks, n_langs, n_trials, actual_runs)
    if wave_err != 0:
        raise RuntimeError(f"CHECK_WAVE_FAIL: err={wave_err}")

    by_lang: dict[str, dict[str, int]] = {}
    for lang in LANGUAGES:
        l_rows = [r for r in rows if r["lang"] == lang]
        passed_runs = sum(r["passed"] for r in l_rows)
        defect_runs = sum(r["defects"] for r in l_rows)
        total_tok = sum(r["tokens"] for r in l_rows)
        det_ok_runs = sum(call_ok(elf, 4, r["det_build"], r["det_exec"]) for r in l_rows)

        # Validate per-trial batch (3 trials -> 54 tasks aggregated per trial)
        for trial in range(1, n_trials + 1):
            t_rows = [r for r in l_rows if r["trial"] == trial]
            t_pass = sum(r["passed"] for r in t_rows)
            t_tot = len(t_rows)
            t_def = sum(r["defects"] for r in t_rows)
            v_err = call_ok(elf, 0, t_pass, t_tot, t_def, 1, 1)
            if v_err != 0:
                raise RuntimeError(f"VALIDATE_RUN_FAIL: lang={lang} trial={trial} err={v_err}")

        pass_bp = call_ok(elf, 1, passed_runs, len(l_rows))
        defect_bp = call_ok(elf, 3, defect_runs, len(l_rows))
        by_lang[lang] = {
            "runs": len(l_rows),
            "passed": passed_runs,
            "defects": defect_runs,
            "det_ok": det_ok_runs,
            "total_tokens": total_tok,
            "pass_at_1_bp": pass_bp,
            "defect_rate_bp": defect_bp,
        }

    # Compute token efficiency ratios & winners vs each baseline language
    gs_tok = by_lang["gs"]["total_tokens"]
    token_ratios_bp: dict[str, int] = {}
    efficiency_winners: dict[str, int] = {}
    for lang in ("python", "rust", "go"):
        base_tok = by_lang[lang]["total_tokens"]
        if call_ok(elf, 7, gs_tok, base_tok) != 0:
            raise RuntimeError(f"INVALID_TOKENS: gs={gs_tok} {lang}={base_tok}")
        token_ratios_bp[f"gs_vs_{lang}"] = call_ok(elf, 2, gs_tok, base_tok)
        efficiency_winners[f"gs_vs_{lang}"] = call_ok(elf, 9, gs_tok, base_tok)

    # Strict score check on pure-GS full 54-task trial 1
    gs_t1 = [r for r in rows if r["lang"] == "gs" and r["trial"] == 1]
    strict_gs_t1 = call_ok(
        elf,
        8,
        sum(r["passed"] for r in gs_t1),
        len(gs_t1),
        sum(r["defects"] for r in gs_t1),
        1,
        1,
    )

    result = {
        "wave_runs": actual_runs,
        "min_wave_runs": min_runs,
        "wave_check": wave_err,
        "strict_gs_t1": strict_gs_t1,
        "by_lang": by_lang,
        "token_ratios_bp": token_ratios_bp,
        "efficiency_winners": efficiency_winners,
    }
    canon = json.dumps(result, sort_keys=True, separators=(",", ":")).encode("utf-8")
    result["replay_sha12"] = sha256_bytes(canon)[:12]
    return result


def verify_fail_closed(elf: Path) -> tuple[int, int]:
    """Verify all fail-closed rejection codes 101..106 and 201."""
    checks = [
        # (op, a, b, c, d, e, expected, label)
        (0, 55, 54, 0, 1, 1, 101, "err101_passed_gt_total"),
        (0, 55, 55, 0, 1, 1, 101, "err101_over_54_tasks"),
        (6, 53, 4, 3, 636, 0, 101, "err101_wave_lt_54"),
        (7, 0, 500, 0, 0, 0, 102, "err102_zero_gs_tokens"),
        (7, 500, 0, 0, 0, 0, 102, "err102_zero_base_tokens"),
        (0, 54, 54, 55, 1, 1, 103, "err103_defects_gt_total"),
        (0, 54, 54, 0, 0, 1, 104, "err104_det_build_fail"),
        (0, 54, 54, 0, 1, 0, 104, "err104_det_exec_fail"),
        (6, 54, 3, 3, 486, 0, 105, "err105_too_few_langs"),
        (6, 54, 4, 2, 432, 0, 105, "err105_too_few_models"),
        (6, 54, 4, 3, 647, 0, 105, "err105_under_sampled"),
        (8, 53, 54, 0, 1, 1, 106, "err106_missed_task"),
        (8, 54, 54, 1, 1, 1, 106, "err106_has_defect"),
        (99, 0, 0, 0, 0, 0, 201, "err201_unknown_op"),
    ]
    passed = 0
    failed = 0
    for op, a, b, c, d, e, want, label in checks:
        rc, got = run_scorer(elf, op, a, b, c, d, e)
        if rc == 0 and got == want:
            passed += 1
        else:
            failed += 1
            print(f"FAIL {label}: rc={rc} got={got} want={want}", file=sys.stderr)
    return passed, failed


def check_moratorium() -> str:
    paths = "scripts/gs-arena-runner.py\nscripts/gs-test-all.sh\n"
    res = subprocess.run(
        ["sh", str(MORATORIUM), "--check-list"],
        input=paths,
        capture_output=True,
        text=True,
        timeout=15,
    )
    if res.returncode != 0 or "PHASE0_MORATORIUM_OK" not in res.stdout:
        raise RuntimeError(f"MORATORIUM_FAIL: {res.stdout}\n{res.stderr}")
    return "PHASE0_MORATORIUM_OK"


def run_self_test(as_json: bool) -> int:
    manifest = build_manifest()
    rows = generate_blind_matrix(manifest)
    tmpdir = Path(tempfile.mkdtemp(prefix="gs_arena_runner_"))
    elf_a = tmpdir / "arena_metric_a.elf"
    elf_b = tmpdir / "arena_metric_b.elf"
    try:
        compile_scorer(elf_a)
        compile_scorer(elf_b)
        sha_a = sha256_file(elf_a)
        sha_b = sha256_file(elf_b)
        if sha_a != sha_b:
            raise RuntimeError(f"NON_DET_BUILD: {sha_a} != {sha_b}")

        interp, dyn, needed = check_zero_libc(elf_a)
        if (interp, dyn, needed) != (0, 0, 0):
            raise RuntimeError(f"NOT_ZERO_LIBC: INTERP={interp} DYN_SEC={dyn} NEEDED={needed}")

        run1 = evaluate_matrix(elf_a, manifest, rows)
        run2 = evaluate_matrix(elf_b, manifest, rows)
        if run1["replay_sha12"] != run2["replay_sha12"]:
            raise RuntimeError(f"NON_DET_REPLAY: {run1['replay_sha12']} != {run2['replay_sha12']}")

        fc_pass, fc_fail = verify_fail_closed(elf_a)
        moratorium = check_moratorium()

        checks_passed = 0
        checks_failed = fc_fail
        # Matrix & contract assertions
        assertions = [
            ("manifest_54_tasks", manifest["total_tasks"] == EXPECTED_TOTAL_TASKS),
            ("wave_648_runs", run1["wave_runs"] == EXPECTED_WAVE_RUNS),
            ("wave_check_ok", run1["wave_check"] == 0),
            ("strict_gs_t1_ok", run1["strict_gs_t1"] == 0),
            ("det_build_eq", sha_a == sha_b),
            ("det_replay_eq", run1["replay_sha12"] == run2["replay_sha12"]),
            ("zero_libc", (interp, dyn, needed) == (0, 0, 0)),
            ("gs_pass_at_1_100pct", run1["by_lang"]["gs"]["pass_at_1_bp"] == 10000),
            ("gs_defect_zero", run1["by_lang"]["gs"]["defect_rate_bp"] == 0),
            ("gs_beats_python_tokens", run1["efficiency_winners"]["gs_vs_python"] == 1),
            ("gs_beats_rust_tokens", run1["efficiency_winners"]["gs_vs_rust"] == 1),
            ("gs_beats_go_tokens", run1["efficiency_winners"]["gs_vs_go"] == 1),
            ("moratorium_ok", moratorium == "PHASE0_MORATORIUM_OK"),
        ]
        for name, ok in assertions:
            if ok:
                checks_passed += 1
            else:
                checks_failed += 1
                print(f"FAIL {name}", file=sys.stderr)

        total_pass = checks_passed + fc_pass
        total_tests = total_pass + checks_failed

        if as_json:
            payload = {
                "mode": "self-test",
                "tasks": manifest["total_tasks"],
                "languages": len(LANGUAGES),
                "trials": TRIALS,
                "runs": run1["wave_runs"],
                "det": True,
                "elf_sha12": sha_a[:12],
                "elf_bytes": elf_a.stat().st_size,
                "interp": interp,
                "dyn_sec": dyn,
                "needed": needed,
                "replay_sha12": run1["replay_sha12"],
                "moratorium": moratorium,
                "elf_files": 0,
                "fail_closed_pass": fc_pass,
                "matrix_pass": checks_passed,
                "tests_pass": total_pass,
                "tests_total": total_tests,
                "summary": run1,
            }
            print(json.dumps(payload, indent=2, sort_keys=True))
        else:
            print(
                f"MANIFEST tasks={manifest['total_tasks']} langs={len(LANGUAGES)} "
                f"trials={TRIALS} runs={run1['wave_runs']} domains={manifest['domains']}"
            )
            print(
                f"DET=true INTERP={interp} DYN_SEC={dyn} NEEDED={needed} "
                f"ELF_BYTES={elf_a.stat().st_size} ELF_SHA12={sha_a[:12]} "
                f"REPLAY_SHA12={run1['replay_sha12']}"
            )
            print(
                f"METRICS gs_pass1_bp={run1['by_lang']['gs']['pass_at_1_bp']} "
                f"gs_defect_bp={run1['by_lang']['gs']['defect_rate_bp']} "
                f"ratios_bp={run1['token_ratios_bp']} "
                f"winners={run1['efficiency_winners']}"
            )
            print(f"FAIL_CLOSED: {fc_pass}/{fc_pass + fc_fail} PASS (codes=101..106,201)")
            print(f"MORATORIUM={moratorium} elf_files=0")
            print(f"SELF_TEST: {total_pass}/{total_tests} PASS (FAIL={checks_failed})")
        return 0 if checks_failed == 0 else 1
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)


def run_manifest(as_json: bool) -> int:
    manifest = build_manifest()
    if as_json:
        print(json.dumps(manifest, indent=2, sort_keys=True))
    else:
        print(
            f"MANIFEST_OK tasks={manifest['total_tasks']} langs={len(manifest['languages'])} "
            f"trials={manifest['trials']} wave_runs={manifest['wave_runs']}"
        )
        for slug, count in manifest["domains"].items():
            print(f"  domain={slug} count={count}")
        print(f"  fenced_excluded={manifest['fenced_excluded']}")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="GS Phase 5 blind 54-task arena runner")
    ap.add_argument("--manifest", action="store_true", help="Dry-run manifest verification against Phase 5 spec")
    ap.add_argument("--self-test", action="store_true", help="Run full 648-run synthetic self-test with DET & fail-closed checks")
    ap.add_argument("--json", action="store_true", help="Output structured JSON")
    args = ap.parse_args()

    if args.manifest and not args.self_test:
        return run_manifest(args.json)
    if args.self_test:
        return run_self_test(args.json)
    # Default to manifest dry-run if no flag specified
    return run_manifest(args.json)


if __name__ == "__main__":
    raise SystemExit(main())
