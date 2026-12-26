#!/usr/bin/env python3
"""End-to-end smoke & determinism test for GS Control-Plane CLI & Semantic Impact Engine.

Verifies:
  1. Real .gs corpus graph build via `scripts/gs graph --json` (det=2/2).
  2. Real symbol lookup via `scripts/gs query --semantic --json hash_symbol`.
  3. Transitive blast radius + minimal mutation domains/checks via
     `scripts/gs impact --semantic --json hash_symbol` (det=2/2).
  4. `scripts/gs verify --dry-run --symbol hash_symbol`.
  5. `scripts/gs evolve --symbol hash_symbol`.
  6. `scripts/gs handoff --json` (det=2/2).
  7. `scripts/gs build --target` forwarding & fail-closed validation.
  8. Fail-closed exit codes (unknown symbol, missing store, missing corpus, bad verb, bad target).
"""

from __future__ import annotations

import json
import subprocess
import sys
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
    # 0. Help lists new control-plane verbs.
    r_help = run_gs("help")
    assert_true(r_help.returncode == 0, f"help failed: {r_help.stderr}")
    for verb in ("graph", "verify", "evolve", "handoff"):
        assert_true(verb in r_help.stdout, f"verb '{verb}' missing from help")

    # 1. Graph det=2/2 on real .gs corpus.
    r_g1 = run_gs("graph", "--json")
    r_g2 = run_gs("graph", "--json")
    assert_true(r_g1.returncode == 0, f"graph #1 failed: {r_g1.stderr}")
    assert_true(r_g2.returncode == 0, f"graph #2 failed: {r_g2.stderr}")
    assert_true(r_g1.stdout == r_g2.stdout, "graph output not det=2/2 byte-identical")
    g = json.loads(r_g1.stdout)
    assert_true(g["ok"] is True, "graph ok!=true")
    assert_true(g["file_count"] > 0, f"expected >0 .gs files, got {g['file_count']}")
    assert_true(g["symbol_count"] > 0, f"expected >0 symbols, got {g['symbol_count']}")
    assert_true(len(g["graph_hash"]) == 64, "invalid graph_hash length")

    # 2. Query real symbol.
    r_q = run_gs("query", "--semantic", "--json", REAL_SYMBOL)
    assert_true(r_q.returncode == 0, f"query failed: {r_q.stderr}")
    q = json.loads(r_q.stdout)
    assert_true(q["ok"] is True and q["symbol"] == REAL_SYMBOL, "query payload mismatch")
    assert_true(len(q["definitions"]) >= 1, "expected >=1 definitions for hash_symbol")
    def_files = {d["file"] for d in q["definitions"]}
    assert_true(
        any("gs_symstore_engine.gs" in f for f in def_files),
        f"expected gs_symstore_engine.gs in definitions, got {def_files}",
    )

    # 3. Impact det=2/2 on real symbol.
    r_i1 = run_gs("impact", "--semantic", "--json", REAL_SYMBOL)
    r_i2 = run_gs("impact", "--semantic", "--json", REAL_SYMBOL)
    assert_true(r_i1.returncode == 0, f"impact #1 failed: {r_i1.stderr}")
    assert_true(r_i2.returncode == 0, f"impact #2 failed: {r_i2.stderr}")
    assert_true(r_i1.stdout == r_i2.stdout, "impact output not det=2/2 byte-identical")
    imp = json.loads(r_i1.stdout)
    assert_true(imp["ok"] is True, "impact ok!=true")
    assert_true(imp["graph_hash"] == g["graph_hash"], "impact graph_hash mismatch")
    assert_true(len(imp["impacted_files"]) >= 1, "expected >=1 impacted files")
    assert_true(
        "symstore_incr" in imp["mutation_domains"],
        f"expected symstore_incr in mutation_domains, got {imp['mutation_domains']}",
    )
    assert_true(
        len(imp["recommended_commands"]) >= 1,
        "expected >=1 recommended_commands",
    )

    # 4. Verify dry-run plan.
    r_v = run_gs("verify", "--dry-run", "--symbol", REAL_SYMBOL)
    assert_true(r_v.returncode == 0, f"verify dry-run failed: {r_v.stderr}")
    vp = json.loads(r_v.stdout)
    assert_true(vp["ok"] is True and vp["mode"] == "dry-run", "verify dry-run mismatch")
    assert_true("symstore_incr" in vp["domains"], f"expected symstore_incr in verify domains, got {vp['domains']}")
    assert_true(len(vp["commands"]) >= 2, "expected catalog + mutation commands in dry-run plan")

    # 5. Evolve read-only plan.
    r_e = run_gs("evolve", "--symbol", REAL_SYMBOL)
    assert_true(r_e.returncode == 0, f"evolve failed: {r_e.stderr}")
    ev = json.loads(r_e.stdout)
    assert_true(ev["ok"] is True and ev["read_only"] is True, "evolve read_only check failed")
    assert_true("scripts/gs-land-catalog.sh" in ev["land_command"], "missing gs-land-catalog.sh in evolve")

    # 6. Handoff det=2/2.
    r_h1 = run_gs("handoff", "--json")
    r_h2 = run_gs("handoff", "--json")
    assert_true(r_h1.returncode == 0 and r_h2.returncode == 0, "handoff failed")
    assert_true(r_h1.stdout == r_h2.stdout, "handoff not det=2/2 byte-identical")
    ho = json.loads(r_h1.stdout)
    assert_true(ho["schema"] == "gs-handoff/v1", f"unexpected handoff schema: {ho.get('schema')}")
    assert_true(ho["mandatory_check_count"] > 0, "expected >0 mandatory checks in handoff")
    assert_true(ho["mutation_domain_count"] > 0, "expected >0 mutation domains in handoff")

    # 7. Fail-closed checks (6 negative cases).
    fc_cases = [
        ("unknown_symbol_impact", ("impact", "--semantic", "--json", "__NO_SUCH_GS_SYMBOL_999__")),
        ("unknown_symbol_query", ("query", "--semantic", "--json", "__NO_SUCH_GS_SYMBOL_999__")),
        ("missing_store", ("graph", "--json", "--store", "/tmp/__missing_gs_store_999__")),
        ("missing_corpus", ("graph", "--json", "--corpus", "/tmp/__missing_gs_corpus_999__")),
        ("bad_verb", ("__no_such_verb_999__",)),
        ("bad_build_target", ("build", "--target", "mips64-invalid-target")),
    ]
    for label, cmd in fc_cases:
        res = run_gs(*cmd)
        assert_true(res.returncode != 0, f"fail-closed case '{label}' unexpectedly exited 0")

    print(
        "PASS: GS-CONTROL-PLANE-CLI-AND-SEMANTIC-IMPACT-ENGINE "
        f"files={g['file_count']} symbols={g['symbol_count']} edges={g['sym_edge_count']} "
        f"domains={','.join(imp['mutation_domains'])} det=2/2 fail_closed={len(fc_cases)}/{len(fc_cases)}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
