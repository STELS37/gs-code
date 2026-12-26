#!/usr/bin/env python3
"""End-to-end smoke, cache benchmark, determinism & fail-closed test for GS Control-Plane CLI.

Verifies:
  1. Content-addressed graph cache cold vs warm latency benchmark (det=2/2 graph_hash).
  2. Negative cache tamper test (1-byte flip -> fail-closed rc=4, CACHE_TAMPERED).
  3. Real symbol lookup & transitive blast radius via `scripts/gs query/impact --semantic`.
  4. Smart `scripts/gs verify --changed-files --dry-run` (domains, mandatory_checks, invariants).
  5. Pre-build capability contract checks via `scripts/gs build --target <t> --project <id> --dry-run`
     (valid x86_64 PASS, planned target rc=3, unsupported cap on wasm32 rc=3, unknown project rc=2).
  6. `scripts/gs evolve` & `scripts/gs handoff --json` (det=2/2).
  7. Fail-closed CLI validation (unknown symbol, missing store, missing corpus, bad verb, bad target).
"""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import time
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
GS_CLI = REPO_ROOT / "scripts" / "gs"
REAL_SYMBOL = "hash_symbol"


def run_gs(*args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [str(GS_CLI), *args],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
        check=False,
        timeout=30,
    )


def assert_true(cond: bool, msg: str) -> None:
    if not cond:
        raise AssertionError(msg)


def main() -> int:
    with tempfile.TemporaryDirectory(prefix="gs_impact_cache_test_") as tmp_dir:
        cache_arg = ["--cache-dir", tmp_dir]

        # 0. Help lists control-plane verbs.
        r_help = run_gs("help")
        assert_true(r_help.returncode == 0, f"help failed: {r_help.stderr}")
        for verb in ("graph", "verify", "evolve", "handoff"):
            assert_true(verb in r_help.stdout, f"verb '{verb}' missing from help")

        # 1. Cold vs Warm cache benchmark + det=2/2.
        t0 = time.perf_counter()
        r_cold = run_gs("graph", "--json", *cache_arg)
        cold_ms = (time.perf_counter() - t0) * 1000.0
        assert_true(r_cold.returncode == 0, f"graph cold failed: {r_cold.stderr}")
        g_cold = json.loads(r_cold.stdout)
        assert_true(g_cold["cache_status"] == "miss", f"expected cold cache miss, got {g_cold['cache_status']}")

        t1 = time.perf_counter()
        r_warm1 = run_gs("graph", "--json", *cache_arg)
        warm1_ms = (time.perf_counter() - t1) * 1000.0
        assert_true(r_warm1.returncode == 0, f"graph warm1 failed: {r_warm1.stderr}")
        g_warm1 = json.loads(r_warm1.stdout)
        assert_true(g_warm1["cache_status"] == "hit", f"expected warm cache hit, got {g_warm1['cache_status']}")
        assert_true(g_warm1["graph_hash"] == g_cold["graph_hash"], "cold vs warm graph_hash mismatch")

        r_warm2 = run_gs("graph", "--json", *cache_arg)
        assert_true(r_warm2.returncode == 0, f"graph warm2 failed: {r_warm2.stderr}")
        assert_true(r_warm1.stdout == r_warm2.stdout, "warm graph output not det=2/2 byte-identical")
        speedup = cold_ms / max(warm1_ms, 0.01)

        # 2. Query & Impact (warm cache).
        r_q = run_gs("query", "--semantic", "--json", REAL_SYMBOL, *cache_arg)
        assert_true(r_q.returncode == 0, f"query failed: {r_q.stderr}")
        q = json.loads(r_q.stdout)
        assert_true(q["ok"] is True and q["cache_status"] == "hit", "query expected cache hit")
        assert_true(len(q["definitions"]) >= 1, "expected >=1 definitions for hash_symbol")

        r_i1 = run_gs("impact", "--semantic", "--json", REAL_SYMBOL, *cache_arg)
        r_i2 = run_gs("impact", "--semantic", "--json", REAL_SYMBOL, *cache_arg)
        assert_true(r_i1.returncode == 0 and r_i2.returncode == 0, f"impact failed: {r_i1.stderr}")
        assert_true(r_i1.stdout == r_i2.stdout, "impact output not det=2/2 byte-identical")
        imp = json.loads(r_i1.stdout)
        assert_true(imp["cache_status"] == "hit", "impact expected cache hit")
        assert_true(imp["graph_hash"] == g_cold["graph_hash"], "impact graph_hash mismatch")
        assert_true("symstore_incr" in imp["mutation_domains"], f"missing symstore_incr in {imp['mutation_domains']}")
        assert_true(len(imp["invariants"]) >= 2, f"expected >=2 invariants, got {imp['invariants']}")

        # 3. Negative cache tamper test -> fail-closed rc=4 CACHE_TAMPERED.
        cache_file = Path(tmp_dir) / "graph-v1.json"
        raw = cache_file.read_text(encoding="utf-8")
        tampered = raw.replace('"symbol_count":', '"symbol_count": ', 1)
        if tampered == raw:
            tampered = raw[:-2] + "X}"
        else:
            # Mutate a real integer inside the cached graph payload so sha256 fails.
            tampered = raw.replace(f'"file_count":{g_cold["file_count"]}', f'"file_count":{g_cold["file_count"] + 1}', 1)
        cache_file.write_text(tampered, encoding="utf-8")
        r_tamper = run_gs("graph", "--json", *cache_arg)
        assert_true(r_tamper.returncode == 4, f"tampered cache expected rc=4, got rc={r_tamper.returncode}")
        assert_true("CACHE_TAMPERED" in r_tamper.stderr, f"expected CACHE_TAMPERED in stderr: {r_tamper.stderr}")

        # Rebuild clean cache for remaining checks.
        cache_file.unlink()
        assert_true(run_gs("graph", "--json", *cache_arg).returncode == 0, "cache rebuild failed")

        # 4. Smart `gs verify --changed-files --dry-run`.
        r_vc = run_gs(
            "verify",
            "--dry-run",
            "--changed-files",
            "tools/gs-symbol-store/gs_symstore_engine.gs",
            *cache_arg,
        )
        assert_true(r_vc.returncode == 0, f"verify --changed-files failed: {r_vc.stderr}")
        vc = json.loads(r_vc.stdout)
        assert_true(vc["ok"] is True and vc["mode"] == "dry-run", "verify changed-files mismatch")
        assert_true("symstore_incr" in vc["domains"], f"expected symstore_incr in {vc['domains']}")
        assert_true("zero-libc-purity" in vc["invariants"], f"expected zero-libc-purity in {vc['invariants']}")
        assert_true(len(vc["commands"]) >= 2, "expected catalog + mutation commands")

        # 5. Pre-build capability contract checks.
        r_b_ok = run_gs("build", "--target", "x86_64-linux-elf64", "--project", "greenchat", "--dry-run")
        assert_true(r_b_ok.returncode == 0, f"valid build contract failed: {r_b_ok.stderr}")
        b_ok = json.loads(r_b_ok.stdout)
        assert_true(b_ok["ok"] is True and b_ok["contract"]["project"] == "greenchat", "build contract mismatch")

        cap_fc_cases = [
            ("build_planned_target", ("build", "--target", "windows-x86_64", "--project", "greenchat", "--dry-run"), 3),
            ("build_unsupported_cap_wasm", ("build", "--target", "wasm32-mvp", "--project", "myvpn", "--dry-run"), 3),
            ("build_unknown_project", ("build", "--target", "x86_64-linux-elf64", "--project", "__no_such_proj_999__", "--dry-run"), 2),
        ]
        for label, cmd, want_rc in cap_fc_cases:
            res = run_gs(*cmd)
            assert_true(res.returncode == want_rc, f"{label}: expected rc={want_rc}, got {res.returncode} stderr={res.stderr}")

        # 6. Evolve & Handoff det=2/2.
        r_e = run_gs("evolve", "--symbol", REAL_SYMBOL, *cache_arg)
        assert_true(r_e.returncode == 0, f"evolve failed: {r_e.stderr}")
        ev = json.loads(r_e.stdout)
        assert_true(ev["read_only"] is True and "scripts/gs-land-catalog.sh" in ev["land_command"], "evolve mismatch")

        r_h1 = run_gs("handoff", "--json", *cache_arg)
        r_h2 = run_gs("handoff", "--json", *cache_arg)
        assert_true(r_h1.returncode == 0 and r_h1.stdout == r_h2.stdout, "handoff not det=2/2")
        ho = json.loads(r_h1.stdout)
        assert_true(ho["schema"] == "gs-handoff/v1", "handoff schema mismatch")

        # 7. General fail-closed checks.
        fc_cases = [
            ("unknown_symbol_impact", ("impact", "--semantic", "--json", "__NO_SUCH_GS_SYMBOL_999__", *cache_arg)),
            ("unknown_symbol_query", ("query", "--semantic", "--json", "__NO_SUCH_GS_SYMBOL_999__", *cache_arg)),
            ("missing_store", ("graph", "--json", "--store", "/tmp/__missing_gs_store_999__", *cache_arg)),
            ("missing_corpus", ("graph", "--json", "--corpus", "/tmp/__missing_gs_corpus_999__", *cache_arg)),
            ("bad_verb", ("__no_such_verb_999__",)),
            ("bad_build_target", ("build", "--target", "mips64-invalid-target")),
        ]
        for label, cmd in fc_cases:
            res = run_gs(*cmd)
            assert_true(res.returncode != 0, f"fail-closed '{label}' unexpectedly exited 0")

        total_fc = len(fc_cases) + len(cap_fc_cases) + 1  # +1 tamper test
        print(
            "PASS: GS-CONTROL-PLANE-IMPACT-CACHE-AND-SMART-VERIFY "
            f"files={g_cold['file_count']} symbols={g_cold['symbol_count']} "
            f"cold_ms={cold_ms:.1f} warm_ms={warm1_ms:.1f} speedup={speedup:.2f}x "
            f"det=2/2 cache_tamper=rc4 fail_closed={total_fc}/{total_fc}"
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
