#!/usr/bin/env python3
"""Fail-closed validator for gs.projects.jsonl against ci/platform-capabilities.json.

Verifies:
1. Every line in gs.projects.jsonl is valid JSON matching schema gs-project-passport/v1.
2. Required contract fields exist: id, kind, version, source, targets, capabilities,
   state_schema, migration, exam.
3. All apps from apps/pure-gs/manifest.json are registered (transition compatibility).
4. source and exam.path exist inside the repository root.
5. Every claimed target exists in ci/platform-capabilities.json and only exec_verified
   targets may be marked "verified" (emit_only/planned cannot impersonate verified).
6. Every capability maps to ci/platform-capabilities.json and obeys support level:
   - unknown -> CAP_UNKNOWN
   - unsupported -> CAP_UNSUPPORTED_ON_TARGET
   - planned -> CAP_PLANNED_NOT_IMPLEMENTED (unless explicitly in deferred_capabilities)
   - partial -> CAP_PARTIAL_CONTRACT_REQUIRED (unless explicitly in partial_ack)
   - frame_budget_ms requires positive numeric frame_budget_ms field.
"""
from __future__ import annotations

import argparse
import copy
import json
import sys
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


def validate_passports(
    entries: list[dict[str, Any]],
    platform_caps: dict[str, Any],
    manifest_apps: list[str],
    root: Path = ROOT,
    check_paths: bool = True,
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

        # source & exam path checks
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

        # state_schema & migration checks
        ss = entry.get("state_schema")
        if not isinstance(ss, dict) or not ss.get("version") or not ss.get("format"):
            errors.append(("PASSPORT_STATE_SCHEMA_INVALID", f"{pid}: invalid state_schema"))
        mig = entry.get("migration")
        if not isinstance(mig, dict) or not mig.get("policy") or not mig.get("rule"):
            errors.append(("PASSPORT_STATE_SCHEMA_INVALID", f"{pid}: invalid migration"))

        # target checks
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

        # capability checks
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
                support_map = p_caps[pkey].get("support", {})
                for vt in verified_targets:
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

    for app_name in manifest_apps:
        if app_name not in seen_ids:
            errors.append(("PASSPORT_MANIFEST_APP_MISSING", f"manifest app {app_name} missing from gs.projects.jsonl"))

    return errors


def run_self_test(
    entries: list[dict[str, Any]],
    platform_caps: dict[str, Any],
    manifest_apps: list[str],
) -> tuple[bool, list[str]]:
    results: list[str] = []
    ok = True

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

    # 2. Emit-only target falsely claimed verified
    e2 = copy.deepcopy(entries)
    e2[0]["targets"]["wasm32-mvp"] = "verified"
    expect_code("emit_only_as_verified", e2, "CAP_PLANNED_NOT_IMPLEMENTED")

    # 3. Partial capability without partial_ack
    e3 = copy.deepcopy(entries)
    e3[0]["capabilities"].append("net_tcp")
    expect_code("partial_without_ack", e3, "CAP_PARTIAL_CONTRACT_REQUIRED")

    # 4. Planned capability without deferred_capabilities
    e4 = copy.deepcopy(entries)
    e4[0]["capabilities"].append("audio")
    expect_code("planned_without_defer", e4, "CAP_PLANNED_NOT_IMPLEMENTED")

    # 5. Missing manifest app
    e5 = [x for x in copy.deepcopy(entries) if x["id"] != "greenchat"]
    expect_code("missing_manifest_app", e5, "PASSPORT_MANIFEST_APP_MISSING")

    # 6. Duplicate id
    e6 = copy.deepcopy(entries)
    e6.append(copy.deepcopy(entries[0]))
    expect_code("duplicate_id", e6, "PASSPORT_DUPLICATE_ID")

    # 7. Missing exam.path
    e7 = copy.deepcopy(entries)
    e7[0]["exam"]["path"] = ""
    expect_code("missing_exam_path", e7, "PASSPORT_MISSING_EXAM")

    # 8. Real catalog passes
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

    if args.self_test:
        if parse_errors:
            print(f"PASSPORT_SELFTEST=FAIL parse_errors={parse_errors}")
            return 1
        ok, results = run_self_test(entries, platform_caps, manifest_apps)
        fail_n = sum(1 for r in results if r.startswith("FAIL:"))
        if args.json:
            print(json.dumps({"ok": ok, "fail": fail_n, "results": results}, indent=2))
        else:
            print(f"GS_PROJECTS_PASSPORT_SELFTEST={'PASS' if ok else 'FAIL'} total={len(results)} fail={fail_n}")
            for r in results:
                if r.startswith("FAIL:"):
                    print(" ", r)
        return 0 if ok else 1

    errors = parse_errors + validate_passports(entries, platform_caps, manifest_apps, check_paths=True)
    ok = len(errors) == 0
    if args.json:
        print(json.dumps({
            "ok": ok,
            "projects": len(entries),
            "manifest_apps_covered": len(manifest_apps),
            "errors": [{"code": c, "detail": d} for c, d in errors],
        }, indent=2))
    else:
        print(
            f"GS_PROJECTS_PASSPORT={'PASS' if ok else 'FAIL'} "
            f"projects={len(entries)} manifest_apps={len(manifest_apps)} errors={len(errors)}"
        )
        for code, detail in errors:
            print(f"  ERROR[{code}]: {detail}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
