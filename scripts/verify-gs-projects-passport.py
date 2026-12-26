#!/usr/bin/env python3
"""Fail-closed validator for gs.projects.jsonl against ci/platform-capabilities.json.

Supports:
  --self-test                      Run negative fail-closed & positive real-catalog tests.
  --project <id>                   Inspect/validate a single project passport.
  --check-target <project> <tgt>   Fail-closed check for a (project, target) pair (exit 3 on deny).
  --check-live-exams               Execute exam.cmd for selected project(s) with timeout.
  --json                           Emit machine-readable JSON output.
"""
from __future__ import annotations

import argparse
import copy
import json
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent

# Canonical passport capability -> ci/platform-capabilities.json key
CAP_MAP = {
    "compute": "effects",
    "clock": "timers_time",
    "fs_ro": "storage",
    "storage_cas": "storage",
    "net_tcp": "network",
    "frame_budget_ms": "graphics",
    "audio": "audio",
}

REQUIRED_FIELDS = (
    "schema",
    "id",
    "kind",
    "version",
    "source",
    "targets",
    "capabilities",
    "state_schema",
    "migration",
    "exam",
)

ALLOWED_TARGET_CLAIMS = {"verified", "emit_only", "planned"}


def load_jsonl(path: Path) -> tuple[list[dict[str, Any]], list[tuple[str, str]]]:
    entries: list[dict[str, Any]] = []
    errors: list[tuple[str, str]] = []
    for lineno, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        line = raw.strip()
        if not line:
            continue
        try:
            obj = json.loads(line)
        except json.JSONDecodeError as exc:
            errors.append(("PASSPORT_SCHEMA_ERROR", f"line {lineno}: invalid JSON: {exc}"))
            continue
        if not isinstance(obj, dict):
            errors.append(("PASSPORT_SCHEMA_ERROR", f"line {lineno}: entry must be object"))
            continue
        entries.append(obj)
    return entries, errors


def check_target_pair(
    entry: dict[str, Any],
    target: str,
    platform_caps: dict[str, Any],
) -> tuple[bool, list[tuple[str, str]]]:
    """Validate whether `entry` is allowed to run on `target` per ci/platform-capabilities.json."""
    pid = str(entry.get("id", "<unknown>"))
    p_targets: dict[str, Any] = platform_caps.get("targets", {})
    p_caps: dict[str, Any] = platform_caps.get("capabilities", {})
    errs: list[tuple[str, str]] = []

    if target not in p_targets:
        return False, [("PASSPORT_UNKNOWN_TARGET", f"{pid}: unknown target {target}")]
    tinfo = p_targets[target]
    if not tinfo.get("exec_verified", False):
        return False, [(
            "CAP_PLANNED_NOT_IMPLEMENTED",
            f"{pid}: target {target} is not exec_verified (status={tinfo.get('emitter_status')})",
        )]

    t_claim = (entry.get("targets") or {}).get(target)
    if t_claim != "verified":
        return False, [(
            "CAP_PLANNED_NOT_IMPLEMENTED",
            f"{pid}: target {target} is marked {t_claim!r} in passport (must be 'verified' to execute)",
        )]

    emitter_status = tinfo.get("emitter_status", "")
    caps = entry.get("capabilities") or []
    partial_ack = set(entry.get("partial_ack") or [])
    deferred = set(entry.get("deferred_capabilities") or [])

    for cap in caps:
        if cap not in CAP_MAP:
            errs.append(("CAP_UNKNOWN", f"{pid}: unknown capability {cap}"))
            continue
        pkey = CAP_MAP[cap]
        if emitter_status.startswith("exec_slice_"):
            if cap == "compute":
                continue
            errs.append((
                "CAP_PLANNED_NOT_IMPLEMENTED",
                f"{pid}: cap {cap} not verified on slice target {target} (emitter_status={emitter_status})",
            ))
            continue
        support_map = p_caps.get(pkey, {}).get("support", {})
        status = support_map.get(target, "unsupported")
        if status == "supported":
            continue
        if status == "partial":
            if cap not in partial_ack:
                errs.append((
                    "CAP_PARTIAL_CONTRACT_REQUIRED",
                    f"{pid}: cap {cap} ({pkey}) is partial on {target} without partial_ack",
                ))
        elif status == "planned":
            if cap not in deferred:
                errs.append((
                    "CAP_PLANNED_NOT_IMPLEMENTED",
                    f"{pid}: cap {cap} ({pkey}) is planned on {target} without deferred_capabilities",
                ))
        else:
            errs.append((
                "CAP_UNSUPPORTED_ON_TARGET",
                f"{pid}: cap {cap} ({pkey}) unsupported on {target} (status={status})",
            ))
    return len(errs) == 0, errs


def validate_passports(
    entries: list[dict[str, Any]],
    platform_caps: dict[str, Any],
    manifest_apps: list[str],
    root: Path = ROOT,
    check_paths: bool = True,
    check_manifest: bool = True,
) -> list[tuple[str, str]]:
    errors: list[tuple[str, str]] = []
    p_targets: dict[str, Any] = platform_caps.get("targets", {})
    p_caps: dict[str, Any] = platform_caps.get("capabilities", {})

    seen_ids: set[str] = set()
    for idx, entry in enumerate(entries):
        pid = str(entry.get("id") or f"<row:{idx}>")
        if entry.get("schema") != "gs-project-passport/v1":
            errors.append(("PASSPORT_SCHEMA_ERROR", f"{pid}: bad schema {entry.get('schema')!r}"))
        for field in REQUIRED_FIELDS:
            if field not in entry:
                errors.append(("PASSPORT_SCHEMA_ERROR", f"{pid}: missing field {field}"))
        raw_id = entry.get("id")
        if isinstance(raw_id, str):
            if raw_id in seen_ids:
                errors.append(("PASSPORT_DUPLICATE_ID", f"{pid}: duplicate project id"))
            seen_ids.add(raw_id)
        else:
            errors.append(("PASSPORT_SCHEMA_ERROR", f"{pid}: id must be non-empty string"))

        src = entry.get("source")
        if not isinstance(src, str) or not src.strip():
            errors.append(("PASSPORT_MISSING_SOURCE", f"{pid}: empty source"))
        elif check_paths and not (root / src).is_file():
            errors.append(("PASSPORT_MISSING_SOURCE", f"{pid}: missing source {src}"))

        exam = entry.get("exam")
        if not isinstance(exam, dict):
            errors.append(("PASSPORT_MISSING_EXAM", f"{pid}: exam must be object"))
        else:
            epath = exam.get("path")
            ecmd = exam.get("cmd")
            if not isinstance(epath, str) or not epath.strip():
                errors.append(("PASSPORT_MISSING_EXAM", f"{pid}: missing exam.path"))
            elif check_paths and not (root / epath).is_file():
                errors.append(("PASSPORT_MISSING_EXAM", f"{pid}: missing exam.path {epath}"))
            if not isinstance(ecmd, list) or not ecmd:
                errors.append(("PASSPORT_MISSING_EXAM", f"{pid}: missing exam.cmd"))

        ss = entry.get("state_schema")
        if not isinstance(ss, dict) or not ss.get("version") or not ss.get("format"):
            errors.append(("PASSPORT_STATE_SCHEMA_INVALID", f"{pid}: invalid state_schema"))
        mig = entry.get("migration")
        if not isinstance(mig, dict) or not mig.get("policy") or not mig.get("rule"):
            errors.append(("PASSPORT_STATE_SCHEMA_INVALID", f"{pid}: invalid migration"))

        targets = entry.get("targets")
        verified_targets: list[str] = []
        if not isinstance(targets, dict) or not targets:
            errors.append(("PASSPORT_UNKNOWN_TARGET", f"{pid}: targets must be non-empty object"))
        else:
            for tname, claim in targets.items():
                if tname not in p_targets:
                    errors.append(("PASSPORT_UNKNOWN_TARGET", f"{pid}: unknown target {tname}"))
                    continue
                if claim not in ALLOWED_TARGET_CLAIMS:
                    errors.append(("PASSPORT_SCHEMA_ERROR", f"{pid}: invalid target claim {tname}={claim!r}"))
                    continue
                tinfo = p_targets[tname]
                if claim == "verified":
                    if not tinfo.get("exec_verified", False):
                        errors.append((
                            "CAP_PLANNED_NOT_IMPLEMENTED",
                            f"{pid}: target {tname} claimed verified but platform exec_verified=false (status={tinfo.get('emitter_status')})",
                        ))
                    else:
                        verified_targets.append(tname)

        caps = entry.get("capabilities")
        partial_ack = set(entry.get("partial_ack") or [])
        deferred = set(entry.get("deferred_capabilities") or [])
        if not isinstance(caps, list) or not caps:
            errors.append(("CAP_UNKNOWN", f"{pid}: capabilities must be non-empty list"))
        else:
            for cap in caps:
                if cap not in CAP_MAP:
                    errors.append(("CAP_UNKNOWN", f"{pid}: unknown capability {cap}"))
                    continue
                pkey = CAP_MAP[cap]
                if pkey not in p_caps:
                    errors.append(("CAP_UNKNOWN", f"{pid}: platform missing key {pkey} for {cap}"))
                    continue
                if cap == "frame_budget_ms":
                    fb = entry.get("frame_budget_ms")
                    if not isinstance(fb, (int, float)) or fb <= 0:
                        errors.append(("PASSPORT_FRAME_BUDGET_INVALID", f"{pid}: invalid frame_budget_ms {fb!r}"))
                for vt in verified_targets:
                    tinfo = p_targets[vt]
                    if str(tinfo.get("emitter_status", "")).startswith("exec_slice_"):
                        if cap == "compute":
                            continue
                        errors.append((
                            "CAP_PLANNED_NOT_IMPLEMENTED",
                            f"{pid}: cap {cap} cannot be verified on slice target {vt} (emitter_status={tinfo.get('emitter_status')})",
                        ))
                        continue
                    support_map = p_caps[pkey].get("support", {})
                    status = support_map.get(vt, "unsupported")
                    if status == "supported":
                        continue
                    if status == "partial":
                        if cap not in partial_ack:
                            errors.append((
                                "CAP_PARTIAL_CONTRACT_REQUIRED",
                                f"{pid}: cap {cap} ({pkey}) is partial on {vt} without partial_ack",
                            ))
                    elif status == "planned":
                        if cap not in deferred:
                            errors.append((
                                "CAP_PLANNED_NOT_IMPLEMENTED",
                                f"{pid}: cap {cap} ({pkey}) is planned on {vt} without deferred_capabilities",
                            ))
                    else:
                        errors.append((
                            "CAP_UNSUPPORTED_ON_TARGET",
                            f"{pid}: cap {cap} ({pkey}) unsupported on {vt} (status={status})",
                        ))

    if check_manifest:
        for app_name in manifest_apps:
            if app_name not in seen_ids:
                errors.append(("PASSPORT_MANIFEST_APP_MISSING", f"manifest app {app_name} missing from gs.projects.jsonl"))

    return errors


def run_live_exams(entries: list[dict[str, Any]], timeout_s: float) -> tuple[bool, list[dict[str, Any]]]:
    results: list[dict[str, Any]] = []
    ok = True
    for entry in entries:
        pid = entry["id"]
        cmd = entry["exam"]["cmd"]
        t0 = time.perf_counter()
        try:
            proc = subprocess.run(
                cmd,
                cwd=str(ROOT),
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                timeout=timeout_s,
            )
            ms = round((time.perf_counter() - t0) * 1000.0, 2)
            passed = proc.returncode == 0
            if not passed:
                ok = False
            results.append({
                "id": pid,
                "ok": passed,
                "returncode": proc.returncode,
                "duration_ms": ms,
                "cmd": cmd,
                "tail": (proc.stdout.strip().splitlines() or proc.stderr.strip().splitlines() or [""])[-1][:180],
            })
        except subprocess.TimeoutExpired:
            ok = False
            results.append({
                "id": pid,
                "ok": False,
                "returncode": -1,
                "duration_ms": round(timeout_s * 1000.0, 2),
                "cmd": cmd,
                "tail": f"TIMEOUT after {timeout_s}s",
            })
    return ok, results


def run_self_test(
    entries: list[dict[str, Any]],
    platform_caps: dict[str, Any],
    manifest_apps: list[str],
) -> tuple[bool, list[str]]:
    results: list[str] = []
    ok = True
    by_id = {e["id"]: e for e in entries}

    def expect_code(label: str, mut_entries: list[dict[str, Any]], code: str) -> None:
        nonlocal ok
        errs = validate_passports(mut_entries, platform_caps, manifest_apps, check_paths=False)
        codes = {c for c, _ in errs}
        if code in codes:
            results.append(f"PASS:{label}->{code}")
        else:
            ok = False
            results.append(f"FAIL:{label}: expected {code}, got {errs}")

    # 1. Unknown capability
    e1 = copy.deepcopy(entries)
    e1[0]["capabilities"].append("teleport_quantum")
    expect_code("unknown_cap", e1, "CAP_UNKNOWN")

    # 2. Planned target falsely claimed verified
    e2 = copy.deepcopy(entries)
    e2[0]["targets"]["windows-x86_64"] = "verified"
    expect_code("planned_target_as_verified", e2, "CAP_PLANNED_NOT_IMPLEMENTED")

    # 3. Non-pure app falsely claiming pure-scalar aarch64/wasm32 verified
    e3 = copy.deepcopy(entries)
    e3[0]["targets"]["aarch64-linux-elf64"] = "verified"
    expect_code("non_pure_on_pure_scalar_target", e3, "CAP_PLANNED_NOT_IMPLEMENTED")

    # 4. Partial capability without partial_ack
    e4 = copy.deepcopy(entries)
    e4[0]["capabilities"].append("net_tcp")
    expect_code("partial_without_ack", e4, "CAP_PARTIAL_CONTRACT_REQUIRED")

    # 5. Planned capability without deferred_capabilities
    e5 = copy.deepcopy(entries)
    e5[0]["capabilities"].append("audio")
    expect_code("planned_without_defer", e5, "CAP_PLANNED_NOT_IMPLEMENTED")

    # 6. Missing manifest app
    e6 = [x for x in copy.deepcopy(entries) if x["id"] != "greenchat"]
    expect_code("missing_manifest_app", e6, "PASSPORT_MANIFEST_APP_MISSING")

    # 7. Duplicate id
    e7 = copy.deepcopy(entries)
    e7.append(copy.deepcopy(entries[0]))
    expect_code("duplicate_id", e7, "PASSPORT_DUPLICATE_ID")

    # 8. Missing exam.path
    e8 = copy.deepcopy(entries)
    e8[0]["exam"]["path"] = ""
    expect_code("missing_exam_path", e8, "PASSPORT_MISSING_EXAM")

    # 9. check_target positive: cross-platform-exam on wasm32-mvp
    ct_ok, ct_errs = check_target_pair(by_id["cross-platform-exam"], "wasm32-mvp", platform_caps)
    if ct_ok:
        results.append("PASS:check_target_cross_platform_wasm32")
    else:
        ok = False
        results.append(f"FAIL:check_target_cross_platform_wasm32: {ct_errs}")

    # 10. check_target negative: greenchat on wasm32-mvp (emit_only)
    ct_bad, _ = check_target_pair(by_id["greenchat"], "wasm32-mvp", platform_caps)
    if not ct_bad:
        results.append("PASS:check_target_greenchat_wasm32_denied")
    else:
        ok = False
        results.append("FAIL:check_target_greenchat_wasm32_denied: unexpectedly allowed")

    # 11. Real catalog passes
    real_errs = validate_passports(entries, platform_caps, manifest_apps, check_paths=True)
    if not real_errs:
        results.append("PASS:real_catalog_clean")
    else:
        ok = False
        results.append(f"FAIL:real_catalog_clean: {real_errs}")

    return ok, results


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--passport", default="gs.projects.jsonl")
    parser.add_argument("--platform-caps", default="ci/platform-capabilities.json")
    parser.add_argument("--manifest", default="apps/pure-gs/manifest.json")
    parser.add_argument("--project", default="", help="Validate/run only the specified project id")
    parser.add_argument("--check-target", nargs=2, metavar=("PROJECT", "TARGET"))
    parser.add_argument("--check-live-exams", action="store_true")
    parser.add_argument("--exam-timeout", type=float, default=30.0)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()

    passport_path = ROOT / args.passport
    platform_path = ROOT / args.platform_caps
    manifest_path = ROOT / args.manifest

    if not passport_path.is_file():
        print(f"PASSPORT_ERROR code=PASSPORT_MISSING_FILE path={args.passport}", file=sys.stderr)
        return 1

    entries, parse_errors = load_jsonl(passport_path)
    platform_caps = json.loads(platform_path.read_text(encoding="utf-8"))
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest_apps = [a["name"] for a in manifest.get("apps", [])]
    by_id = {e.get("id"): e for e in entries if isinstance(e.get("id"), str)}

    if args.check_target:
        pid, tgt = args.check_target
        entry = by_id.get(pid)
        if not entry:
            msg = f"unknown project '{pid}' in {args.passport}"
            if args.json:
                print(json.dumps({"ok": False, "code": "PASSPORT_UNKNOWN_PROJECT", "error": msg}))
            else:
                print(f"PASSPORT_CHECK_TARGET=FAIL code=PASSPORT_UNKNOWN_PROJECT {msg}")
            return 3
        ok, errs = check_target_pair(entry, tgt, platform_caps)
        if args.json:
            print(json.dumps({
                "ok": ok,
                "project": pid,
                "target": tgt,
                "source": entry.get("source"),
                "entry_fn": entry.get("entry_fn"),
                "capabilities": entry.get("capabilities"),
                "errors": [{"code": c, "detail": d} for c, d in errs],
            }, indent=2))
        else:
            print(f"PASSPORT_CHECK_TARGET={'PASS' if ok else 'FAIL'} project={pid} target={tgt} errors={len(errs)}")
            for c, d in errs:
                print(f"  ERROR[{c}]: {d}")
        return 0 if ok else 3

    if args.self_test:
        if parse_errors:
            print(f"PASSPORT_SELFTEST=FAIL parse_errors={parse_errors}")
            return 1
        ok, results = run_self_test(entries, platform_caps, manifest_apps)
        fail_n = sum(1 for r in results if r.startswith("FAIL:"))
        if args.json:
            print(json.dumps({"ok": ok, "total": len(results), "fail": fail_n, "results": results}, indent=2))
        else:
            print(f"GS_PROJECTS_PASSPORT_SELFTEST={'PASS' if ok else 'FAIL'} total={len(results)} fail={fail_n}")
            for r in results:
                if r.startswith("FAIL:"):
                    print(" ", r)
        return 0 if ok else 1

    selected = entries
    check_manifest = True
    if args.project:
        if args.project not in by_id:
            print(f"PASSPORT_ERROR code=PASSPORT_UNKNOWN_PROJECT project={args.project}")
            return 3
        selected = [by_id[args.project]]
        check_manifest = False

    errors = parse_errors + validate_passports(
        selected, platform_caps, manifest_apps, check_paths=True, check_manifest=check_manifest
    )
    exam_ok = True
    exam_results: list[dict[str, Any]] = []
    if args.check_live_exams and not errors:
        exam_ok, exam_results = run_live_exams(selected, args.exam_timeout)

    ok = len(errors) == 0 and exam_ok
    if args.json:
        payload: dict[str, Any] = {
            "ok": ok,
            "projects": len(selected),
            "manifest_apps_covered": len(manifest_apps) if check_manifest else None,
            "errors": [{"code": c, "detail": d} for c, d in errors],
        }
        if args.check_live_exams:
            payload["exams"] = exam_results
        print(json.dumps(payload, indent=2))
    else:
        print(
            f"GS_PROJECTS_PASSPORT={'PASS' if ok else 'FAIL'} "
            f"projects={len(selected)} errors={len(errors)}"
            + (f" exams_ok={sum(1 for x in exam_results if x['ok'])}/{len(exam_results)}" if args.check_live_exams else "")
        )
        for code, detail in errors:
            print(f"  ERROR[{code}]: {detail}")
        for er in exam_results:
            if not er["ok"]:
                print(f"  EXAM_FAIL[{er['id']}] rc={er['returncode']}: {er['tail']}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
