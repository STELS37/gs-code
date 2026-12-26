#!/usr/bin/env python3
"""Cross-module mutation-testing harness for Master Plan P4 (30 mutations).

Runs 30 meaningful semantic mutations in isolated /tmp/ copies sourced from
`origin/main` (falling back to working tree only if a file is not yet committed),
never mutating the repository working tree.

Targets & declarative mandatory catalog checks:
  - Domain A (M01..M15): std/office_exact_contract.gs -> test-std-office-exact-contract
  - Domain B (M16..M24): std/office_2048_contract.gs  -> test-office-2048-e2e
  - Domain C (M25..M30): ci/mandatory-checks.json & scripts/verify-mandatory-catalog.py
                         -> verify-mandatory-catalog.py / mandatory-catalog-selftest

Exits 0 iff baseline checks pass AND all 30/30 mutants are killed by their
declared mandatory check (matching expected failure signatures for catalog checks).
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GIT_REF = os.environ.get("GS_MUTATION_REF", "origin/main")


@dataclass(frozen=True)
class Mutant:
    mid: str
    domain: str
    target_rel: str
    category: str
    description: str
    search: str
    replace: str
    check_id: str
    expected_marker: str = ""
    use_json_mutator: str = ""


def _build_mutants() -> list[Mutant]:
    return [
        # ---- Domain A: std/office_exact_contract.gs (15 mutations) ----
        Mutant(
            mid="M01",
            domain="office_exact",
            target_rel="std/office_exact_contract.gs",
            category="source_identity",
            description="Drop source_id mixing in oec_row_tag",
            search="let h1 = oec_mix(h0, source_id) in",
            replace="let h1 = h0 in",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M02",
            domain="office_exact",
            target_rel="std/office_exact_contract.gs",
            category="row_membership",
            description="Replace additive mod31 with XOR in oec_multiset_add (duplicates cancel)",
            search="(row_tag <= 0) ? 0 : oec_add_mod31(acc_tag, row_tag);",
            replace="(row_tag <= 0) ? 0 : (acc_tag ^ row_tag);",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M03",
            domain="office_exact",
            target_rel="std/office_exact_contract.gs",
            category="row_order",
            description="Make oec_chain_step commutative/order-blind",
            search="let h = (((base * 16777619) & 2147483647) ^ row_tag) & 2147483647 in",
            replace="let h = oec_add_mod31(base, row_tag) in",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M04",
            domain="office_exact",
            target_rel="std/office_exact_contract.gs",
            category="sum_check",
            description="Drop exp_sum != act_sum check in oec_verify_membership",
            search="(exp_sum != act_sum) ? 101 :",
            replace="(0 == 1) ? 101 :",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M05",
            domain="office_exact",
            target_rel="std/office_exact_contract.gs",
            category="count_check",
            description="Drop exp_cnt != act_cnt check in oec_verify_membership",
            search="(exp_cnt != act_cnt) ? 102 :",
            replace="(0 == 1) ? 102 :",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M06",
            domain="office_exact",
            target_rel="std/office_exact_contract.gs",
            category="row_membership",
            description="Drop exp_tag != act_tag check in oec_verify_membership",
            search="(exp_tag != act_tag) ? 103 : 0;",
            replace="(0 == 1) ? 103 : 0;",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M07",
            domain="office_exact",
            target_rel="std/office_exact_contract.gs",
            category="row_order",
            description="Drop exp_chain != act_chain check in oec_verify_ordered_report",
            search="(exp_chain != act_chain) ? 104 : 0;",
            replace="(0 == 1) ? 104 : 0;",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M08",
            domain="office_exact",
            target_rel="std/office_exact_contract.gs",
            category="currency",
            description="Relax mixed-currency check (ccy_a != ccy_b)",
            search="(ccy_a != ccy_b) ? 202 :",
            replace="(0 == 1) ? 202 :",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M09",
            domain="office_exact",
            target_rel="std/office_exact_contract.gs",
            category="off_by_one",
            description="Off-by-one overflow ceiling (sum > cap -> sum > cap + 1)",
            search="sum > cap) ? 203 : 0;",
            replace="sum > cap + 1) ? 203 : 0;",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M10",
            domain="office_exact",
            target_rel="std/office_exact_contract.gs",
            category="dependency_order",
            description="Relax strictly monotonic sequence check (<= -> <)",
            search="(prev_seq < 0 || next_seq <= prev_seq) ? 302 :",
            replace="(prev_seq < 0 || next_seq < prev_seq) ? 302 :",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M11",
            domain="office_exact",
            target_rel="std/office_exact_contract.gs",
            category="dependency_order",
            description="Allow skipped lifecycle steps (next_step != prev_step + 1 -> next_step <= prev_step)",
            search="(next_step != prev_step + 1) ? 303 : 0;",
            replace="(next_step <= prev_step) ? 303 : 0;",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M12",
            domain="office_exact",
            target_rel="std/office_exact_contract.gs",
            category="dependency_order",
            description="Weaken prerequisite bitmask coverage (== required -> != 0)",
            search="(((done_mask & required_mask) == required_mask) ? 0 : 304);",
            replace="(((done_mask & required_mask) != 0) ? 0 : 304);",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M13",
            domain="office_exact",
            target_rel="std/office_exact_contract.gs",
            category="revision_isolation",
            description="Drop cross-revision context/snapshot leakage check",
            search="(ctx_rev != req_rev || snap_rev != req_rev) ? 403 :",
            replace="(0 == 1) ? 403 :",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M14",
            domain="office_exact",
            target_rel="std/office_exact_contract.gs",
            category="durability_fsync",
            description="Bypass fsync durability check in oec_atomic_commit_check",
            search="(fsync_ok != 1) ? 504 :",
            replace="(0 == 1) ? 504 :",
            check_id="test-std-office-exact-contract",
        ),
        Mutant(
            mid="M15",
            domain="office_exact",
            target_rel="std/office_exact_contract.gs",
            category="receipt_check",
            description="Bypass receipt verification in oec_atomic_commit_check",
            search="(receipt_ok != 1) ? 506 : 0;",
            replace="(0 == 1) ? 506 : 0;",
            check_id="test-std-office-exact-contract",
        ),
        # ---- Domain B: std/office_2048_contract.gs (9 mutations) ----
        Mutant(
            mid="M16",
            domain="office_2048",
            target_rel="std/office_2048_contract.gs",
            category="off_by_one",
            description="Off-by-one upper bound in o2048_source_valid (<= 4 -> <= 5)",
            search="(src_id >= 1 && src_id <= 4) ? 1 : 0;",
            replace="(src_id >= 1 && src_id <= 5) ? 1 : 0;",
            check_id="test-office-2048-e2e",
        ),
        Mutant(
            mid="M17",
            domain="office_2048",
            target_rel="std/office_2048_contract.gs",
            category="off_by_one",
            description="Off-by-one tax rate ceiling (> 10000 -> > 10001)",
            search="rate_bps > 10000) ? -1 :",
            replace="rate_bps > 10001) ? -1 :",
            check_id="test-office-2048-e2e",
        ),
        Mutant(
            mid="M18",
            domain="office_2048",
            target_rel="std/office_2048_contract.gs",
            category="arithmetic",
            description="Off-by-one divisor in o2048_calc_tax_minor (/ 10000 -> / 10001)",
            search="((amount_minor * rate_bps) / 10000);",
            replace="((amount_minor * rate_bps) / 10001);",
            check_id="test-office-2048-e2e",
        ),
        Mutant(
            mid="M19",
            domain="office_2048",
            target_rel="std/office_2048_contract.gs",
            category="off_by_one",
            description="Boundary flip on policy limit (> limit_minor -> >= limit_minor)",
            search="(amount_minor > limit_minor ? 2 : 3)));",
            replace="(amount_minor >= limit_minor ? 2 : 3)));",
            check_id="test-office-2048-e2e",
        ),
        Mutant(
            mid="M20",
            domain="office_2048",
            target_rel="std/office_2048_contract.gs",
            category="policy_bypass",
            description="Bypass sanctions_clear rejection in o2048_policy_decide",
            search="(sanctions_clear == 0 ? 0 :",
            replace="(0 == 1 ? 0 :",
            check_id="test-office-2048-e2e",
        ),
        Mutant(
            mid="M21",
            domain="office_2048",
            target_rel="std/office_2048_contract.gs",
            category="source_identity",
            description="Drop src_id from o2048_row_digest hash input",
            search="row_id * 1009 + curr_code * 31 + src_id * 7 + salt",
            replace="row_id * 1009 + curr_code * 31 + 0 + salt",
            check_id="test-office-2048-e2e",
        ),
        Mutant(
            mid="M22",
            domain="office_2048",
            target_rel="std/office_2048_contract.gs",
            category="currency",
            description="Bypass currency check in o2048_check_batch_integrity",
            search="curr_ok != 1 ? o2048_err_currency() :",
            replace="0 == 1 ? o2048_err_currency() :",
            check_id="test-office-2048-e2e",
        ),
        Mutant(
            mid="M23",
            domain="office_2048",
            target_rel="std/office_2048_contract.gs",
            category="row_membership",
            description="Bypass membership fingerprint in o2048_check_batch_integrity",
            search="(member_fp != ref_fp ? o2048_err_row_membership() :",
            replace="(0 == 1 ? o2048_err_row_membership() :",
            check_id="test-office-2048-e2e",
        ),
        Mutant(
            mid="M24",
            domain="office_2048",
            target_rel="std/office_2048_contract.gs",
            category="receipt_check",
            description="Bypass history hash/receipt check in o2048_check_history_preserved",
            search="((old_hash != reread_hash || receipt_linked != 1) ? o2048_err_history_tamper() : o2048_err_ok()));",
            replace="((0 == 1) ? o2048_err_history_tamper() : o2048_err_ok()));",
            check_id="test-office-2048-e2e",
        ),
        # ---- Domain C: Declarative Catalog & Selfhost Validator (6 mutations) ----
        Mutant(
            mid="M25",
            domain="catalog",
            target_rel="ci/mandatory-checks.json",
            category="catalog_duplicate",
            description="Inject duplicate check ID (test-std-schema) in catalog",
            search="",
            replace="",
            check_id="mandatory-catalog-validate",
            expected_marker="DUPLICATE_ID: test-std-schema",
            use_json_mutator="dup_id",
        ),
        Mutant(
            mid="M26",
            domain="catalog",
            target_rel="ci/mandatory-checks.json",
            category="catalog_schema",
            description="Drop required field real_failure_mode from pkg-cli-test",
            search="",
            replace="",
            check_id="mandatory-catalog-validate",
            expected_marker="MISSING_FIELD[pkg-cli-test]: real_failure_mode",
            use_json_mutator="drop_field",
        ),
        Mutant(
            mid="M27",
            domain="catalog",
            target_rel="ci/mandatory-checks.json",
            category="catalog_input",
            description="Inject missing input path std/nonexistent_mutant.gs in catalog",
            search="",
            replace="",
            check_id="mandatory-catalog-validate",
            expected_marker="MISSING_INPUT[test-std-office-exact-contract]: std/nonexistent_mutant.gs",
            use_json_mutator="bad_input",
        ),
        Mutant(
            mid="M28",
            domain="catalog",
            target_rel="ci/mandatory-checks.json",
            category="catalog_discovery",
            description="Drop test-std-office-exact-contract from catalog (uncatalogued script)",
            search="",
            replace="",
            check_id="mandatory-catalog-validate",
            expected_marker="UNCATALOGUED_TEST_SCRIPT: scripts/test-std-office-exact-contract.py",
            use_json_mutator="drop_check",
        ),
        Mutant(
            mid="M29",
            domain="catalog",
            target_rel="ci/mandatory-checks.json",
            category="catalog_tool",
            description="Point driver-p3 tool to missing executable scripts/missing_tool_mutant.elf",
            search="",
            replace="",
            check_id="mandatory-catalog-validate",
            expected_marker="MISSING_TOOL[driver-p3]: scripts/missing_tool_mutant.elf",
            use_json_mutator="bad_tool",
        ),
        Mutant(
            mid="M30",
            domain="catalog",
            target_rel="scripts/verify-mandatory-catalog.py",
            category="validator_logic",
            description="Disable duplicate-ID detection inside verify-mandatory-catalog.py",
            search="if cid in seen_ids:",
            replace="if False and cid in seen_ids:",
            check_id="mandatory-catalog-selftest",
            expected_marker="SELFTEST_FAIL[duplicate_id]",
        ),
    ]


def _git_show_bytes(rel: str) -> bytes | None:
    proc = subprocess.run(
        ["git", "show", f"{GIT_REF}:{rel}"],
        cwd=str(ROOT),
        capture_output=True,
    )
    if proc.returncode == 0:
        return proc.stdout
    return None


def _materialize_file_from_ref(iso: Path, rel: str) -> None:
    dest = iso / rel
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.is_symlink() or dest.exists():
        dest.unlink()
    data = _git_show_bytes(rel)
    if data is not None:
        dest.write_bytes(data)
    else:
        src = ROOT / rel
        if src.is_file():
            shutil.copy2(src, dest)
    # Preserve executable bit when present on disk
    src = ROOT / rel
    if src.is_file() and os.access(src, os.X_OK):
        os.chmod(dest, 0o755)


def _make_isolated_root(tmp_parent: Path, copy_dirs: set[str], ref_files: list[str]) -> Path:
    iso = tmp_parent / "repo"
    iso.mkdir()
    for item in ROOT.iterdir():
        dest = iso / item.name
        if item.name in copy_dirs:
            shutil.copytree(item, dest, symlinks=True)
        else:
            dest.symlink_to(item)
    for rel in ref_files:
        _materialize_file_from_ref(iso, rel)
    # Ensure scripts/test-office-2048-e2e.py resolves ROOT relative to the isolated copy
    e2e = iso / "scripts" / "test-office-2048-e2e.py"
    if e2e.is_file() and not e2e.is_symlink():
        txt = e2e.read_text(encoding="utf-8")
        old_root = 'ROOT = Path("/srv/projects/gs-code")'
        if old_root in txt:
            e2e.write_text(txt.replace(old_root, "ROOT = Path(__file__).resolve().parent.parent", 1), encoding="utf-8")
    # Isolate ELF_A/ELF_B in scripts/test-std-office-exact-contract.py to avoid shared /tmp/ races
    oec = iso / "scripts" / "test-std-office-exact-contract.py"
    if oec.is_file() and not oec.is_symlink():
        txt = oec.read_text(encoding="utf-8")
        old_a = 'ELF_A = Path("/tmp/gs_office_exact_contract_a.elf")'
        old_b = 'ELF_B = Path("/tmp/gs_office_exact_contract_b.elf")'
        if old_a in txt and old_b in txt:
            txt = txt.replace(old_a, f'ELF_A = Path({str(tmp_parent / "oec_a.elf")!r})', 1)
            txt = txt.replace(old_b, f'ELF_B = Path({str(tmp_parent / "oec_b.elf")!r})', 1)
            oec.write_text(txt, encoding="utf-8")
    return iso


def _apply_json_mutator(path: Path, kind: str) -> None:
    data = json.loads(path.read_text(encoding="utf-8"))
    checks = data["checks"]
    if kind == "dup_id":
        match = next(c for c in checks if c.get("id") == "test-std-schema")
        checks.append(dict(match))
    elif kind == "drop_field":
        for c in checks:
            if c.get("id") == "pkg-cli-test":
                c.pop("real_failure_mode", None)
                break
    elif kind == "bad_input":
        for c in checks:
            if c.get("id") == "test-std-office-exact-contract":
                c["inputs"] = list(c["inputs"]) + ["std/nonexistent_mutant.gs"]
                break
    elif kind == "drop_check":
        data["checks"] = [c for c in checks if c.get("id") != "test-std-office-exact-contract"]
    elif kind == "bad_tool":
        for c in checks:
            if c.get("id") == "driver-p3":
                c["tool"] = "scripts/missing_tool_mutant.elf"
                break
    else:
        raise ValueError(f"unknown json mutator: {kind}")
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


def _run_check(iso: Path, check_id: str) -> subprocess.CompletedProcess[str]:
    if check_id == "test-std-office-exact-contract":
        cmd = ["python3", "scripts/test-std-office-exact-contract.py"]
    elif check_id == "test-office-2048-e2e":
        cmd = ["python3", "scripts/test-office-2048-e2e.py"]
    elif check_id == "mandatory-catalog-validate":
        cmd = ["python3", "scripts/verify-mandatory-catalog.py"]
    elif check_id == "mandatory-catalog-selftest":
        cmd = ["python3", "scripts/verify-mandatory-catalog.py", "--self-test"]
    else:
        raise ValueError(f"unknown check_id: {check_id}")
    return subprocess.run(cmd, cwd=str(iso), capture_output=True, text=True, timeout=120)


def _run_single_mutant(m: Mutant) -> dict:
    t0 = time.monotonic()
    copy_dirs = {m.target_rel.split("/", 1)[0]}
    ref_files = [m.target_rel]
    if m.check_id == "test-office-2048-e2e":
        copy_dirs.add("scripts")
        ref_files.append("scripts/test-office-2048-e2e.py")
    elif m.check_id == "test-std-office-exact-contract":
        copy_dirs.add("scripts")
        ref_files.append("scripts/test-std-office-exact-contract.py")
    elif m.check_id == "mandatory-catalog-validate":
        copy_dirs.add("scripts")
        ref_files.append("scripts/verify-mandatory-catalog.py")

    with tempfile.TemporaryDirectory(prefix=f"gs_mut30_{m.mid}_") as td:
        iso = _make_isolated_root(Path(td), copy_dirs, ref_files)
        target = iso / m.target_rel
        if not target.is_file():
            return {
                "id": m.mid,
                "domain": m.domain,
                "category": m.category,
                "target": m.target_rel,
                "description": m.description,
                "check_id": m.check_id,
                "status": "ERROR",
                "elapsed_ms": round((time.monotonic() - t0) * 1000, 1),
                "reason": f"target missing: {m.target_rel}",
            }

        if m.use_json_mutator:
            _apply_json_mutator(target, m.use_json_mutator)
        else:
            src = target.read_text(encoding="utf-8")
            count = src.count(m.search)
            if count != 1:
                return {
                    "id": m.mid,
                    "domain": m.domain,
                    "category": m.category,
                    "target": m.target_rel,
                    "description": m.description,
                    "check_id": m.check_id,
                    "status": "ERROR",
                    "elapsed_ms": round((time.monotonic() - t0) * 1000, 1),
                    "reason": f"search string matched {count} times (expected 1)",
                }
            target.write_text(src.replace(m.search, m.replace, 1), encoding="utf-8")

        proc = _run_check(iso, m.check_id)
        combined = (proc.stdout + "\n" + proc.stderr).strip()
        killed = proc.returncode != 0
        if killed and m.expected_marker:
            killed = m.expected_marker in combined
        reason_line = ""
        for line in combined.splitlines():
            line_s = line.strip()
            if not line_s:
                continue
            if m.expected_marker and m.expected_marker in line_s:
                reason_line = line_s
                break
            if any(k in line_s for k in ("FAIL", "AssertionError", "RuntimeError", "ERROR", "DUPLICATE_ID", "MISSING_", "UNCATALOGUED_")):
                reason_line = line_s
                break
        if not reason_line and combined:
            reason_line = combined.splitlines()[-1].strip()
        # Prefer actual AssertionError/RuntimeError exception message over traceback source lines
        for line in reversed(combined.splitlines()):
            ls = line.strip()
            if ls.startswith(("AssertionError:", "RuntimeError:", "SELFTEST_FAIL[", "MANDATORY_CATALOG_FAIL")):
                if not m.expected_marker or m.expected_marker in ls:
                    reason_line = ls
                    break
        return {
            "id": m.mid,
            "domain": m.domain,
            "category": m.category,
            "target": m.target_rel,
            "description": m.description,
            "check_id": m.check_id,
            "status": "KILLED" if killed else "SURVIVED",
            "rc": proc.returncode,
            "elapsed_ms": round((time.monotonic() - t0) * 1000, 1),
            "reason": reason_line[:200],
        }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--json-out", default="", help="Write structured JSON report to path")
    ap.add_argument("--only", default="", help="Comma-separated mutant IDs to run")
    args = ap.parse_args()

    mutants = _build_mutants()
    if args.only:
        wanted = {x.strip() for x in args.only.split(",") if x.strip()}
        mutants = [m for m in mutants if m.mid in wanted]

    t_start = time.monotonic()
    domains = {m.domain for m in mutants}
    baseline = {}
    with tempfile.TemporaryDirectory(prefix="gs_mut30_baseline_") as td:
        iso = _make_isolated_root(
            Path(td),
            {"std", "scripts", "ci"},
            [
                "std/office_exact_contract.gs",
                "std/office_2048_contract.gs",
                "ci/mandatory-checks.json",
                "scripts/verify-mandatory-catalog.py",
                "scripts/test-std-office-exact-contract.py",
                "scripts/test-office-2048-e2e.py",
            ],
        )
        for dom, cid in [
            ("office_exact", "test-std-office-exact-contract"),
            ("office_2048", "test-office-2048-e2e"),
            ("catalog", "mandatory-catalog-selftest"),
        ]:
            if dom in domains:
                p = _run_check(iso, cid)
                baseline[cid] = p.returncode
                if p.returncode != 0:
                    sys.stderr.write(f"BASELINE_FAIL {cid} rc={p.returncode}\n{p.stdout}\n{p.stderr}\n")
                    return 2

    results = []
    for m in mutants:
        res = _run_single_mutant(m)
        results.append(res)
        print(f"[{res['status']:8s}] {res['id']} ({res['domain']:12s} | {res['category']:18s}) rc={res.get('rc', -1)} {res['elapsed_ms']:7.1f}ms  {res['reason']}")

    killed = sum(1 for r in results if r["status"] == "KILLED")
    survived = [r for r in results if r["status"] == "SURVIVED"]
    errors = [r for r in results if r["status"] == "ERROR"]
    total = len(results)
    total_ms = round((time.monotonic() - t_start) * 1000, 1)

    summary = {
        "schema": "gs-cross-module-mutations/v1",
        "git_ref": GIT_REF,
        "total": total,
        "killed": killed,
        "survived": len(survived),
        "errors": len(errors),
        "kill_rate_pct": round(100.0 * killed / total, 2) if total else 0.0,
        "total_elapsed_ms": total_ms,
        "baseline": baseline,
        "results": results,
    }

    if args.json_out:
        Path(args.json_out).write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")

    print(f"\nMUTATION_TESTING_SUMMARY killed={killed}/{total} survived={len(survived)} errors={len(errors)} kill_rate={summary['kill_rate_pct']}% elapsed_ms={total_ms}")
    return 0 if (killed == total and not survived and not errors) else 1


if __name__ == "__main__":
    raise SystemExit(main())
