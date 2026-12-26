#!/usr/bin/env python3
"""Fail-closed validator for ci/platform-capabilities.json (gs-platform-capabilities/v1).

Checks:
  - valid JSON with zero duplicate keys
  - zero unknown top-level or nested keys
  - fail-closed invariants (no silent fallback, no adapter business logic)
  - 2-context core admission rule (>= 2 independent contexts, no hacks/dialects)
  - target IDs aligned with scripts/gs-target-emit.py
  - all backing_refs exist in repository
  - valid capability support statuses and game exam contract

Usage:
  python3 scripts/verify-platform-capabilities.py [--manifest PATH] [--root PATH]
  python3 scripts/verify-platform-capabilities.py --self-test
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_MANIFEST = ROOT / "ci" / "platform-capabilities.json"

ALLOWED_TOP_KEYS = {
    "schema_version",
    "doc_ref",
    "updated_at",
    "office_role",
    "core_admission_rule",
    "fail_closed",
    "targets",
    "capabilities",
    "game_exam",
    "universality_matrix",
}
ALLOWED_CORE_KEYS = {
    "min_independent_contexts",
    "must_fix_real_blocker",
    "require_zero_regression",
    "forbid_product_specific_hacks",
    "forbid_new_dialects",
}
ALLOWED_FAIL_CLOSED_KEYS = {
    "silent_fallback_allowed",
    "adapter_business_logic_allowed",
    "error_codes",
}
ALLOWED_TARGET_KEYS = {
    "target_id",
    "emitter_status",
    "exec_verified",
    "format",
    "source_ref",
}
ALLOWED_CAP_KEYS = {
    "description",
    "backing_refs",
    "effect_tokens",
    "support",
}
ALLOWED_GAME_EXAM_KEYS = {
    "step_signature",
    "deterministic_logic_isolated_from_io",
    "requires_replay",
    "requires_save_migration",
    "heavy_checks_phase",
    "target_frame_budget_ms",
    "budget_status",
    "metrics",
    "hidden_task_phases",
}
ALLOWED_MATRIX_KEYS = {
    "games",
    "interactive_apps",
    "office_diagnostic",
    "servers_and_db",
    "system_and_compute",
    "cross_platform_two_targets",
}
ALLOWED_SUPPORT_STATUS = {"supported", "partial", "emit_only", "planned", "unsupported"}
ALLOWED_EMITTER_STATUS = {"verified", "exec_slice_linear_mem_io", "emit_only", "planned"}
REQUIRED_ERROR_CODES = {
    "CAP_UNKNOWN",
    "CAP_UNSUPPORTED_ON_TARGET",
    "CAP_PLANNED_NOT_IMPLEMENTED",
    "CAP_PARTIAL_CONTRACT_REQUIRED",
    "CAP_EFFECT_DENIED",
}
KNOWN_EMITTER_TARGET_IDS = {
    "x86_64-linux-elf64": 1,
    "aarch64-linux-elf64": 2,
    "wasm32-mvp": 3,
}


def _no_dup_pairs(pairs: list[tuple[str, object]]) -> dict[str, object]:
    obj: dict[str, object] = {}
    for k, v in pairs:
        if k in obj:
            raise ValueError(f"DUPLICATE_JSON_KEY: {k}")
        obj[k] = v
    return obj


def validate_manifest(manifest_path: Path, root: Path, check_files: bool = True) -> list[str]:
    errors: list[str] = []
    if not manifest_path.is_file():
        return [f"MISSING_MANIFEST: {manifest_path}"]

    try:
        data = json.loads(manifest_path.read_text(encoding="utf-8"), object_pairs_hook=_no_dup_pairs)
    except Exception as exc:
        return [f"INVALID_JSON: {exc}"]

    if not isinstance(data, dict):
        return ["ROOT_NOT_OBJECT"]

    unknown_top = set(data.keys()) - ALLOWED_TOP_KEYS
    missing_top = ALLOWED_TOP_KEYS - set(data.keys())
    if unknown_top:
        errors.append(f"UNKNOWN_TOP_KEYS: {sorted(unknown_top)}")
    if missing_top:
        errors.append(f"MISSING_TOP_KEYS: {sorted(missing_top)}")

    if data.get("schema_version") != "gs-platform-capabilities/v1":
        errors.append(f"BAD_SCHEMA_VERSION: {data.get('schema_version')!r}")
    if data.get("office_role") != "diagnostic_example_only":
        errors.append("OFFICE_ROLE_MUST_BE_DIAGNOSTIC_EXAMPLE_ONLY")

    doc_ref = data.get("doc_ref")
    if check_files and isinstance(doc_ref, str) and not (root / doc_ref).is_file():
        errors.append(f"MISSING_DOC_REF: {doc_ref}")

    core = data.get("core_admission_rule")
    if not isinstance(core, dict):
        errors.append("BAD_CORE_ADMISSION_RULE")
    else:
        if set(core.keys()) != ALLOWED_CORE_KEYS:
            errors.append(f"CORE_RULE_KEYS_MISMATCH: {sorted(set(core.keys()) ^ ALLOWED_CORE_KEYS)}")
        if not isinstance(core.get("min_independent_contexts"), int) or core["min_independent_contexts"] < 2:
            errors.append("CORE_RULE_REQUIRES_AT_LEAST_2_CONTEXTS")
        for flag in ("must_fix_real_blocker", "require_zero_regression", "forbid_product_specific_hacks", "forbid_new_dialects"):
            if core.get(flag) is not True:
                errors.append(f"CORE_RULE_FLAG_MUST_BE_TRUE: {flag}")

    fc = data.get("fail_closed")
    if not isinstance(fc, dict):
        errors.append("BAD_FAIL_CLOSED")
    else:
        if set(fc.keys()) != ALLOWED_FAIL_CLOSED_KEYS:
            errors.append(f"FAIL_CLOSED_KEYS_MISMATCH: {sorted(set(fc.keys()) ^ ALLOWED_FAIL_CLOSED_KEYS)}")
        if fc.get("silent_fallback_allowed") is not False:
            errors.append("SILENT_FALLBACK_MUST_BE_FALSE")
        if fc.get("adapter_business_logic_allowed") is not False:
            errors.append("ADAPTER_BUSINESS_LOGIC_MUST_BE_FALSE")
        ec = fc.get("error_codes")
        if not isinstance(ec, dict) or set(ec.keys()) != REQUIRED_ERROR_CODES:
            errors.append("FAIL_CLOSED_ERROR_CODES_MISMATCH")

    targets = data.get("targets")
    if not isinstance(targets, dict) or not targets:
        errors.append("EMPTY_OR_INVALID_TARGETS")
        targets = {}
    else:
        for tname, tinfo in targets.items():
            if not isinstance(tinfo, dict):
                errors.append(f"BAD_TARGET[{tname}]")
                continue
            if set(tinfo.keys()) != ALLOWED_TARGET_KEYS:
                errors.append(f"TARGET_KEYS_MISMATCH[{tname}]: {sorted(set(tinfo.keys()) ^ ALLOWED_TARGET_KEYS)}")
            if tinfo.get("emitter_status") not in ALLOWED_EMITTER_STATUS:
                errors.append(f"BAD_EMITTER_STATUS[{tname}]: {tinfo.get('emitter_status')!r}")
            if not isinstance(tinfo.get("exec_verified"), bool):
                errors.append(f"BAD_EXEC_VERIFIED[{tname}]")
            if tinfo.get("emitter_status") in {"emit_only", "planned"} and tinfo.get("exec_verified") is True:
                errors.append(f"UNVERIFIED_TARGET_MARKED_EXEC_VERIFIED[{tname}]")
            sref = tinfo.get("source_ref")
            if check_files and isinstance(sref, str) and not (root / sref).exists():
                errors.append(f"MISSING_TARGET_SOURCE_REF[{tname}]: {sref}")
        for tname, expected_id in KNOWN_EMITTER_TARGET_IDS.items():
            if tname not in targets:
                errors.append(f"MISSING_EMITTER_TARGET: {tname}")
            elif targets[tname].get("target_id") != expected_id:
                errors.append(f"TARGET_ID_MISMATCH[{tname}]: expected {expected_id}")

    caps = data.get("capabilities")
    if not isinstance(caps, dict) or not caps:
        errors.append("EMPTY_OR_INVALID_CAPABILITIES")
    else:
        target_names = set(targets.keys())
        for cname, cinfo in caps.items():
            if not isinstance(cinfo, dict):
                errors.append(f"BAD_CAP[{cname}]")
                continue
            if set(cinfo.keys()) != ALLOWED_CAP_KEYS:
                errors.append(f"CAP_KEYS_MISMATCH[{cname}]: {sorted(set(cinfo.keys()) ^ ALLOWED_CAP_KEYS)}")
            brefs = cinfo.get("backing_refs")
            if not isinstance(brefs, list):
                errors.append(f"BAD_BACKING_REFS[{cname}]")
            elif check_files:
                for ref in brefs:
                    if not isinstance(ref, str) or not (root / ref).exists():
                        errors.append(f"MISSING_BACKING_REF[{cname}]: {ref}")
            sup = cinfo.get("support")
            if not isinstance(sup, dict):
                errors.append(f"BAD_SUPPORT_MAP[{cname}]")
            else:
                if set(sup.keys()) != target_names:
                    errors.append(f"SUPPORT_TARGETS_MISMATCH[{cname}]")
                for tname, status in sup.items():
                    if status not in ALLOWED_SUPPORT_STATUS:
                        errors.append(f"BAD_SUPPORT_STATUS[{cname}.{tname}]: {status!r}")
                    if tname in targets and not targets[tname].get("exec_verified") and status in {"supported", "partial"}:
                        errors.append(f"CAP_CLAIMS_SUPPORT_ON_UNVERIFIED_TARGET[{cname}.{tname}]")

    gx = data.get("game_exam")
    if not isinstance(gx, dict):
        errors.append("BAD_GAME_EXAM")
    else:
        if set(gx.keys()) != ALLOWED_GAME_EXAM_KEYS:
            errors.append(f"GAME_EXAM_KEYS_MISMATCH: {sorted(set(gx.keys()) ^ ALLOWED_GAME_EXAM_KEYS)}")
        if gx.get("budget_status") != "target_only_not_achieved":
            errors.append("GAME_EXAM_BUDGET_STATUS_MUST_BE_TARGET_ONLY")
        if gx.get("deterministic_logic_isolated_from_io") is not True:
            errors.append("GAME_EXAM_MUST_ISOLATE_IO")

    mat = data.get("universality_matrix")
    if not isinstance(mat, dict) or set(mat.keys()) != ALLOWED_MATRIX_KEYS:
        errors.append("UNIVERSALITY_MATRIX_KEYS_MISMATCH")

    return errors


def run_self_test() -> int:
    passed = 0
    failed = 0

    def check(label: str, cond: bool) -> None:
        nonlocal passed, failed
        if cond:
            passed += 1
        else:
            failed += 1
            print(f"FAIL: {label}", file=sys.stderr)

    base = json.loads(DEFAULT_MANIFEST.read_text(encoding="utf-8"))
    with tempfile.TemporaryDirectory(prefix="gs_cap_selftest_") as td:
        tmp = Path(td)

        # 1. Valid manifest passes
        check("valid_manifest", len(validate_manifest(DEFAULT_MANIFEST, ROOT, check_files=True)) == 0)

        # 2. Duplicate key rejected
        dup_path = tmp / "dup.json"
        dup_path.write_text('{"schema_version":"gs-platform-capabilities/v1","schema_version":"x"}', encoding="utf-8")
        check("reject_duplicate_key", any("DUPLICATE_JSON_KEY" in e for e in validate_manifest(dup_path, ROOT, check_files=False)))

        # 3. Unknown top key rejected
        unk = dict(base)
        unk["unexpected_field"] = 1
        unk_path = tmp / "unk.json"
        unk_path.write_text(json.dumps(unk), encoding="utf-8")
        check("reject_unknown_key", any("UNKNOWN_TOP_KEYS" in e for e in validate_manifest(unk_path, ROOT, check_files=False)))

        # 4. Silent fallback rejected
        sfb = json.loads(json.dumps(base))
        sfb["fail_closed"]["silent_fallback_allowed"] = True
        sfb_path = tmp / "sfb.json"
        sfb_path.write_text(json.dumps(sfb), encoding="utf-8")
        check("reject_silent_fallback", any("SILENT_FALLBACK_MUST_BE_FALSE" in e for e in validate_manifest(sfb_path, ROOT, check_files=False)))

        # 5. Claiming support on unverified target rejected
        unv = json.loads(json.dumps(base))
        unv["capabilities"]["audio"]["support"]["wasm32-mvp"] = "supported"
        unv_path = tmp / "unv.json"
        unv_path.write_text(json.dumps(unv), encoding="utf-8")
        check("reject_unverified_support_claim", any("CAP_CLAIMS_SUPPORT_ON_UNVERIFIED_TARGET" in e for e in validate_manifest(unv_path, ROOT, check_files=False)))

    if failed:
        print(f"PLATFORM_CAPS_SELFTEST_FAIL passed={passed} failed={failed}", file=sys.stderr)
        return 1
    print(f"PLATFORM_CAPS_SELFTEST_PASS passed={passed} failed={failed}")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="Validate ci/platform-capabilities.json fail-closed.")
    ap.add_argument("--manifest", type=Path, default=DEFAULT_MANIFEST)
    ap.add_argument("--root", type=Path, default=ROOT)
    ap.add_argument("--self-test", action="store_true")
    args = ap.parse_args()

    if args.self_test:
        return run_self_test()

    errors = validate_manifest(args.manifest, args.root, check_files=True)
    if errors:
        print(f"PLATFORM_CAPS_FAIL errors={len(errors)}", file=sys.stderr)
        for e in errors:
            print(f"  - {e}", file=sys.stderr)
        return 1
    data = json.loads(args.manifest.read_text(encoding="utf-8"))
    print(
        f"PLATFORM_CAPS_PASS schema={data['schema_version']} "
        f"targets={len(data['targets'])} capabilities={len(data['capabilities'])}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
