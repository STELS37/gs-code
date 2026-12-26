#!/usr/bin/env python3
"""Fail-closed validator and runner for GS Code's declarative mandatory CI catalog.

Replaces unverified implicit coverage of the collapsed 33-line `.github/workflows/ci.yml`
with an explicit, auditable obligation catalog (`evolution/ci-mandatory-catalog.json`).

Any missing, duplicate, stale, cyclic, unregistered, or failing mandatory check is
strictly a FAIL (nonzero exit code), never a SKIP or green status.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REQUIRED_CHECK_FIELDS = (
    "id",
    "source",
    "tool",
    "inputs",
    "depends_on",
    "expected",
    "real_failures",
    "verified_at",
    "max_age_days",
    "mandatory",
    "legacy_obligations",
    "command",
    "status",
)

RC_OK = 0
RC_SCHEMA = 10
RC_DUPLICATE = 11
RC_MISSING_PATH = 12
RC_DEPENDENCY = 13
RC_STALE = 14
RC_UNREGISTERED = 15
RC_OBLIGATION_GAP = 16
RC_MISSING_REQUIRED = 17
RC_RUN_FAIL = 18


def parse_iso_date(value: str) -> dt.date:
    return dt.date.fromisoformat(value)


def detect_cycle(graph: dict[str, list[str]]) -> list[str] | None:
    color: dict[str, int] = {}
    stack: list[str] = []

    def dfs(node: str) -> list[str] | None:
        color[node] = 1
        stack.append(node)
        for nxt in graph.get(node, []):
            c = color.get(nxt, 0)
            if c == 1:
                idx = stack.index(nxt)
                return stack[idx:] + [nxt]
            if c == 0:
                res = dfs(nxt)
                if res:
                    return res
        stack.pop()
        color[node] = 2
        return None

    for n in graph:
        if color.get(n, 0) == 0:
            res = dfs(n)
            if res:
                return res
    return None


def topo_order(graph: dict[str, list[str]]) -> list[str]:
    visited: set[str] = set()
    order: list[str] = []

    def dfs(node: str) -> None:
        if node in visited:
            return
        visited.add(node)
        for dep in graph.get(node, []):
            dfs(dep)
        order.append(node)

    for n in sorted(graph):
        dfs(n)
    return order


def validate_catalog(
    repo_root: Path,
    catalog_path: Path,
    *,
    today: dt.date | None = None,
    require_ids: list[str] | None = None,
    check_unregistered: bool = True,
) -> tuple[int, list[str], dict]:
    errors: list[tuple[int, str]] = []
    if today is None:
        today = dt.date.today()

    if not catalog_path.is_file():
        return RC_SCHEMA, [f"CATALOG_MISSING: {catalog_path}"], {}

    try:
        data = json.loads(catalog_path.read_text(encoding="utf-8"))
    except Exception as exc:
        return RC_SCHEMA, [f"CATALOG_INVALID_JSON: {exc}"], {}

    if data.get("schema_version") != "gs-ci-catalog/v1":
        errors.append((RC_SCHEMA, f"BAD_SCHEMA_VERSION: {data.get('schema_version')!r}"))

    legacy = data.get("legacy_baseline")
    if not isinstance(legacy, dict) or not legacy.get("legacy_named_steps"):
        errors.append((RC_SCHEMA, "MISSING_LEGACY_BASELINE"))

    checks = data.get("checks")
    if not isinstance(checks, list) or not checks:
        return RC_SCHEMA, ["EMPTY_OR_INVALID_CHECKS"], data

    by_id: dict[str, dict] = {}
    graph: dict[str, list[str]] = {}
    registered_sources: set[str] = set()

    for idx, chk in enumerate(checks):
        if not isinstance(chk, dict):
            errors.append((RC_SCHEMA, f"CHECK_NOT_OBJECT: index={idx}"))
            continue
        missing_fields = [f for f in REQUIRED_CHECK_FIELDS if f not in chk]
        if missing_fields:
            errors.append((RC_SCHEMA, f"MISSING_FIELDS: id={chk.get('id', idx)} fields={missing_fields}"))
            continue

        cid = chk["id"]
        if not isinstance(cid, str) or not cid.strip():
            errors.append((RC_SCHEMA, f"INVALID_ID: index={idx}"))
            continue
        if cid in by_id:
            errors.append((RC_DUPLICATE, f"DUPLICATE_CHECK_ID: {cid}"))
            continue

        by_id[cid] = chk
        graph[cid] = list(chk["depends_on"]) if isinstance(chk["depends_on"], list) else []

        if chk["mandatory"] and chk["status"] != "active":
            errors.append((RC_MISSING_REQUIRED, f"MANDATORY_CHECK_NOT_ACTIVE: {cid} status={chk['status']}"))

        src = chk["source"]
        registered_sources.add(src)
        src_path = repo_root / src
        if not src_path.exists():
            errors.append((RC_MISSING_PATH, f"MISSING_SOURCE: id={cid} path={src}"))

        if not isinstance(chk["inputs"], list) or not chk["inputs"]:
            errors.append((RC_SCHEMA, f"EMPTY_INPUTS: id={cid}"))
        else:
            for inp in chk["inputs"]:
                if not (repo_root / inp).exists():
                    errors.append((RC_MISSING_PATH, f"MISSING_INPUT: id={cid} path={inp}"))

        if not isinstance(chk["real_failures"], list) or not chk["real_failures"]:
            errors.append((RC_SCHEMA, f"EMPTY_REAL_FAILURES: id={cid}"))

        if not isinstance(chk["command"], list) or not chk["command"]:
            errors.append((RC_SCHEMA, f"EMPTY_COMMAND: id={cid}"))

        try:
            vdate = parse_iso_date(str(chk["verified_at"]))
            max_age = int(chk["max_age_days"])
            age = (today - vdate).days
            if age > max_age:
                errors.append((RC_STALE, f"STALE_CHECK: id={cid} age_days={age} max_age_days={max_age}"))
            if age < -1:
                errors.append((RC_STALE, f"FUTURE_VERIFIED_AT: id={cid} verified_at={vdate}"))
        except Exception as exc:
            errors.append((RC_STALE, f"INVALID_VERIFIED_AT: id={cid} err={exc}"))

    for cid, deps in graph.items():
        for dep in deps:
            if dep not in by_id:
                errors.append((RC_DEPENDENCY, f"UNKNOWN_DEPENDENCY: id={cid} dep={dep}"))

    cyc = detect_cycle(graph)
    if cyc:
        errors.append((RC_DEPENDENCY, f"DEPENDENCY_CYCLE: {' -> '.join(cyc)}"))

    obligations = data.get("obligation_mapping")
    if not isinstance(obligations, dict) or not obligations:
        errors.append((RC_OBLIGATION_GAP, "MISSING_OBLIGATION_MAPPING"))
    else:
        for ob_id, ob in obligations.items():
            if not isinstance(ob, dict):
                errors.append((RC_OBLIGATION_GAP, f"INVALID_OBLIGATION: {ob_id}"))
                continue
            status = ob.get("status")
            if status == "covered":
                covered_by = ob.get("covered_by", [])
                if not covered_by:
                    errors.append((RC_OBLIGATION_GAP, f"OBLIGATION_UNCOVERED: {ob_id}"))
                for cid in covered_by:
                    if cid not in by_id:
                        errors.append((RC_OBLIGATION_GAP, f"OBLIGATION_MISSING_CHECK: {ob_id} -> {cid}"))
                    elif not by_id[cid]["mandatory"]:
                        errors.append((RC_OBLIGATION_GAP, f"OBLIGATION_NON_MANDATORY_CHECK: {ob_id} -> {cid}"))
            elif status == "retired_by_moratorium":
                if not ob.get("reason"):
                    errors.append((RC_OBLIGATION_GAP, f"RETIRED_OBLIGATION_NO_REASON: {ob_id}"))
            else:
                errors.append((RC_OBLIGATION_GAP, f"OBLIGATION_BAD_STATUS: {ob_id} status={status}"))

    if require_ids:
        for rid in require_ids:
            if rid not in by_id:
                errors.append((RC_MISSING_REQUIRED, f"MISSING_REQUIRED_CHECK: {rid}"))
            elif not by_id[rid]["mandatory"] or by_id[rid]["status"] != "active":
                errors.append((RC_MISSING_REQUIRED, f"REQUIRED_CHECK_INACTIVE: {rid}"))

    if check_unregistered:
        scripts_dir = repo_root / "scripts"
        if scripts_dir.is_dir():
            for p in sorted(scripts_dir.glob("test-*.py")):
                rel = f"scripts/{p.name}"
                if rel not in registered_sources:
                    errors.append((RC_UNREGISTERED, f"UNREGISTERED_TEST_SCRIPT: {rel}"))

    if errors:
        return errors[0][0], [msg for _, msg in errors], data
    return RC_OK, [], data


def run_catalog(repo_root: Path, catalog_path: Path, only_ids: list[str] | None = None) -> int:
    rc, errs, data = validate_catalog(repo_root, catalog_path)
    if rc != 0:
        for e in errs:
            print(f"FAIL: {e}", file=sys.stderr)
        return rc

    by_id = {c["id"]: c for c in data["checks"]}
    graph = {c["id"]: list(c["depends_on"]) for c in data["checks"]}
    order = topo_order(graph)
    if only_ids:
        wanted = set(only_ids)
        missing = sorted(wanted - set(by_id))
        if missing:
            print(f"FAIL: MISSING_REQUIRED_CHECK: {missing}", file=sys.stderr)
            return RC_MISSING_REQUIRED
        order = [cid for cid in order if cid in wanted]

    passed = 0
    failed = 0
    for cid in order:
        chk = by_id[cid]
        if not chk["mandatory"]:
            continue
        cmd = chk["command"]
        exp_rc = int(chk["expected"].get("exit_code", 0))
        print(f"==> [catalog] {cid}")
        proc = subprocess.run(cmd, cwd=repo_root)
        if proc.returncode == exp_rc:
            passed += 1
        else:
            print(f"FAIL: {cid} rc={proc.returncode} expected={exp_rc}", file=sys.stderr)
            failed += 1
    print(f"CATALOG_SUMMARY: PASS={passed} FAIL={failed} TOTAL={passed + failed}")
    return RC_OK if failed == 0 else RC_RUN_FAIL


def self_test() -> int:
    """Prove fail-closed FAIL behavior on every mandatory-catalog defect class."""
    with tempfile.TemporaryDirectory(prefix="gs_ci_cat_st_") as td:
        root = Path(td)
        (root / "scripts").mkdir(parents=True)
        (root / "scripts" / "ok.sh").write_text("#!/bin/sh\nexit 0\n", encoding="utf-8")
        cat_path = root / "catalog.json"

        def make_base() -> dict:
            return {
                "schema_version": "gs-ci-catalog/v1",
                "legacy_baseline": {"legacy_named_steps": 1222},
                "obligation_mapping": {
                    "core_ok": {"status": "covered", "covered_by": ["chk-ok"]},
                },
                "checks": [
                    {
                        "id": "chk-ok",
                        "source": "scripts/ok.sh",
                        "tool": "sh",
                        "inputs": ["scripts/ok.sh"],
                        "depends_on": [],
                        "expected": {"exit_code": 0},
                        "real_failures": ["script_nonzero_exit"],
                        "verified_at": dt.date.today().isoformat(),
                        "max_age_days": 30,
                        "mandatory": True,
                        "legacy_obligations": ["core_ok"],
                        "command": ["sh", "scripts/ok.sh"],
                        "status": "active",
                    }
                ],
            }

        def expect(name: str, data: dict, want_rc: int, **kwargs) -> None:
            cat_path.write_text(json.dumps(data), encoding="utf-8")
            rc, errs, _ = validate_catalog(root, cat_path, **kwargs)
            assert rc == want_rc, f"{name}: got rc={rc} errs={errs}, want rc={want_rc}"
            print(f"PASS: selftest-{name} (rc={rc})")

        expect("valid-baseline", make_base(), RC_OK)

        d_miss = make_base()
        d_miss["checks"] = []
        expect("missing-mandatory-check", d_miss, RC_SCHEMA)

        d_ob = make_base()
        d_ob["obligation_mapping"]["core_missing"] = {"status": "covered", "covered_by": ["no-such-check"]}
        expect("obligation-missing-check", d_ob, RC_OBLIGATION_GAP)

        d_dup = make_base()
        d_dup["checks"].append(dict(d_dup["checks"][0]))
        expect("duplicate-check-id", d_dup, RC_DUPLICATE)

        d_stale = make_base()
        d_stale["checks"][0]["verified_at"] = "2020-01-01"
        expect("stale-check", d_stale, RC_STALE)

        d_src = make_base()
        d_src["checks"][0]["source"] = "scripts/nonexistent.sh"
        expect("missing-source", d_src, RC_MISSING_PATH)

        d_cyc = make_base()
        d_cyc["checks"][0]["depends_on"] = ["chk-ok"]
        expect("dependency-cycle", d_cyc, RC_DEPENDENCY)

        expect("require-id-missing", make_base(), RC_MISSING_REQUIRED, require_ids=["chk-deleted"])

        (root / "scripts" / "test-rogue.py").write_text("pass\n", encoding="utf-8")
        expect("unregistered-test-script", make_base(), RC_UNREGISTERED)

        print("CATALOG_SELFTEST: 9/9 PASS")
    return RC_OK



def run_gs_gate(repo_root: Path, src_rel: str) -> int:
    """Compile a pure-GS gate into a temp dir, execute under env={}, assert rc==0."""
    src_path = repo_root / src_rel
    if not src_path.is_file():
        print(f"FAIL: MISSING_GS_GATE: {src_rel}", file=sys.stderr)
        return RC_MISSING_PATH
    compiler = repo_root / "scripts" / "gs-selfhost-compile.sh"
    if not compiler.is_file():
        print(f"FAIL: MISSING_COMPILER: {compiler}", file=sys.stderr)
        return RC_MISSING_PATH
    with tempfile.TemporaryDirectory(prefix="gs_cat_gate_") as td:
        out_elf = Path(td) / (src_path.stem + ".elf")
        comp = subprocess.run(
            ["bash", str(compiler), str(src_path), str(out_elf), "--no-isolate", "--regions", "0", "--scalars", "0"],
            cwd=repo_root,
            capture_output=True,
            text=True,
            timeout=60,
        )
        if comp.returncode != 0:
            print(f"FAIL: COMPILE_FAILED {src_rel} rc={comp.returncode}: {(comp.stdout + comp.stderr).strip()}", file=sys.stderr)
            return RC_RUN_FAIL
        run = subprocess.run(
            [str(out_elf)],
            input=b"\x00" * 8,
            env={},
            capture_output=True,
            timeout=30,
        )
        if run.returncode != 0:
            print(f"FAIL: GS_GATE_FAILED {src_rel} rc={run.returncode}", file=sys.stderr)
            return RC_RUN_FAIL
        print(f"PASS: gs-gate {src_rel} (rc=0, env={{}}, elf_bytes={out_elf.stat().st_size})")
    return RC_OK


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=str(Path(__file__).resolve().parent.parent))
    ap.add_argument("--catalog", default="evolution/ci-mandatory-catalog.json")
    ap.add_argument("--validate", action="store_true")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--run", action="store_true")
    ap.add_argument("--self-test", action="store_true")
    ap.add_argument("--require-id", action="append", default=[])
    ap.add_argument("--only", action="append", default=[])
    ap.add_argument("--run-gs-gate", default=None)
    args = ap.parse_args()

    if args.self_test:
        return self_test()

    repo_root = Path(args.root).resolve()
    cat_path = repo_root / args.catalog

    if args.validate or args.list:
        rc, errs, data = validate_catalog(
            repo_root, cat_path, require_ids=args.require_id or None
        )
        if rc != 0:
            for e in errs:
                print(f"FAIL: {e}", file=sys.stderr)
            return rc
        checks = data["checks"]
        mandatory = [c for c in checks if c["mandatory"]]
        obs = data["obligation_mapping"]
        covered = sum(1 for v in obs.values() if v.get("status") == "covered")
        retired = sum(1 for v in obs.values() if v.get("status") == "retired_by_moratorium")
        print(
            f"CATALOG_OK: checks={len(checks)} mandatory={len(mandatory)} "
            f"obligations_covered={covered} obligations_retired={retired} "
            f"legacy_named_steps={data['legacy_baseline']['legacy_named_steps']}"
        )
        if args.list:
            for c in checks:
                print(f"  - {c['id']} ({c['source']}) mandatory={c['mandatory']} status={c['status']}")
        return RC_OK

    if args.run_gs_gate:
        return run_gs_gate(repo_root, args.run_gs_gate)

    if args.run:
        return run_catalog(repo_root, cat_path, only_ids=args.only or None)

    ap.print_help()
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
