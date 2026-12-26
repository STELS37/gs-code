#!/usr/bin/env python3
"""Fail-closed declarative mandatory CI check catalog validator and runner.

Eliminates silent-skip false greens (e.g. `[ -x foo ] && run_step ...`).
Fails (non-zero exit) if ANY mandatory check in `ci/mandatory-checks.json` is:
  - missing required canonical gs-ci-catalog/v1 fields (id, source, tool,
    inputs, depends_on, expected, real_failures, verified_at, max_age_days,
    mandatory, legacy_obligations, command, status)
  - duplicated by id
  - pointing to a missing/non-executable tool or missing input path
  - omitting an on-disk scripts/test-*.{py,sh} file not in exempt_scripts

Usage:
  python3 scripts/verify-mandatory-catalog.py [--catalog PATH] [--root PATH] [--json]
  python3 scripts/verify-mandatory-catalog.py --self-test
  python3 scripts/verify-mandatory-catalog.py --run-check <id>
"""

import argparse
import fcntl
import glob
import json
import os
import shutil
import subprocess
import sys
import tempfile

# Canonical source-file relocations applied by --repair-moved-inputs and
# --merge-catalog so concurrent landings never resurrect pre-refactor paths.
MOVED_INPUT_REMAP = {
    "std/office_exact_contract.gs": "integration/e2e-contracts/office_exact_contract.gs",
    "std/office_2048_contract.gs": "integration/e2e-contracts/office_2048_contract.gs",
    "std/greenchat_e2e_contract.gs": "integration/e2e-contracts/greenchat_e2e_contract.gs",
    "std/slteshka_e2e_contract.gs": "integration/e2e-contracts/slteshka_e2e_contract.gs",
    "std/frame_abi_triad_verifier.gs": "integration/e2e-triad/frame_abi_triad_verifier.gs",
}

# Gitignored runtime binaries that belong in `dependencies`, not tracked `inputs`.
RUNTIME_BINARY_DEPS = {
    "selfhost-pure-gs/bin/gs_driver_p3.elf",
    "selfhost-pure-gs/runtime/gs_driver_p3.elf",
}


def repair_entry_paths(entry, remap=None):
    """Canonicalize relocated input paths and move runtime binaries to dependencies."""
    if not isinstance(entry, dict):
        return entry, 0
    mapping = MOVED_INPUT_REMAP if remap is None else remap
    changed = 0
    out = dict(entry)
    inputs = out.get("inputs")
    deps = list(out.get("runtime_dependencies") or []) if isinstance(out.get("runtime_dependencies"), list) else []
    if isinstance(inputs, list):
        new_inputs = []
        seen = set()
        for inp in inputs:
            if not isinstance(inp, str):
                new_inputs.append(inp)
                continue
            mapped = mapping.get(inp, inp)
            if mapped != inp:
                changed += 1
            if mapped in RUNTIME_BINARY_DEPS:
                if mapped not in deps:
                    deps.append(mapped)
                changed += 1
                continue
            if mapped not in seen:
                seen.add(mapped)
                new_inputs.append(mapped)
        out["inputs"] = new_inputs
    if deps:
        out["runtime_dependencies"] = deps
    return out, changed


def merge_catalog_data(base_data, incoming_data, prefer_incoming=False, repair_paths=True):
    """Deterministic union merge of two catalog dicts by check `id`.

    Never drops a check present only in `base_data` or only in `incoming_data`.
    Preserves `base_data` order and appends newly introduced IDs in sorted order.
    """
    base_checks = base_data.get("checks") if isinstance(base_data.get("checks"), list) else []
    inc_checks = incoming_data.get("checks") if isinstance(incoming_data.get("checks"), list) else []
    by_id = {}
    order = []
    for entry in base_checks:
        if not isinstance(entry, dict) or not entry.get("id"):
            continue
        cid = entry["id"]
        if cid not in by_id:
            order.append(cid)
        by_id[cid] = entry
    added = []
    for entry in inc_checks:
        if not isinstance(entry, dict) or not entry.get("id"):
            continue
        cid = entry["id"]
        if cid not in by_id:
            by_id[cid] = entry
            added.append(cid)
        elif prefer_incoming:
            by_id[cid] = entry
    merged_checks = []
    repairs = 0
    for cid in order + sorted(added):
        entry = by_id[cid]
        if repair_paths:
            entry, n = repair_entry_paths(entry)
            repairs += n
        merged_checks.append(entry)

    out = dict(base_data)
    out["checks"] = merged_checks
    exempt = sorted(set(base_data.get("exempt_scripts") or []) | set(incoming_data.get("exempt_scripts") or []))
    if exempt or "exempt_scripts" in base_data or "exempt_scripts" in incoming_data:
        out["exempt_scripts"] = exempt
    return out, {"added": len(added), "total": len(merged_checks), "repairs": repairs}


def atomic_write_json(path, data, lock_path=None):
    """Write JSON atomically via temp file + os.replace (optionally under flock)."""
    payload = json.dumps(data, indent=2, ensure_ascii=False) + "\n"
    target_dir = os.path.dirname(os.path.abspath(path)) or "."
    os.makedirs(target_dir, exist_ok=True)

    def _write():
        fd, tmp_path = tempfile.mkstemp(prefix=".mandatory_checks_", suffix=".tmp", dir=target_dir)
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                f.write(payload)
                f.flush()
                os.fsync(f.fileno())
            os.replace(tmp_path, path)
        except Exception:
            if os.path.exists(tmp_path):
                os.unlink(tmp_path)
            raise

    if lock_path:
        with open(lock_path, "a+", encoding="utf-8") as lf:
            fcntl.flock(lf.fileno(), fcntl.LOCK_EX)
            try:
                _write()
            finally:
                fcntl.flock(lf.fileno(), fcntl.LOCK_UN)
    else:
        _write()

REQUIRED_FIELDS = (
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

LIST_FIELDS = ("inputs", "depends_on", "real_failures", "legacy_obligations", "command")
NONEMPTY_LIST_FIELDS = ("real_failures", "command")

BUILTIN_TOOLS = {"sh", "bash", "python3", "git", "env"}


def _is_nonempty(val):
    if val is None:
        return False
    if isinstance(val, str):
        return bool(val.strip())
    if isinstance(val, (list, dict)):
        return len(val) > 0
    return True


def _resolve_tool(tool, root):
    if tool in BUILTIN_TOOLS:
        return shutil.which(tool)
    if os.path.isabs(tool):
        return tool if os.path.exists(tool) else None
    candidate = os.path.join(root, tool)
    return candidate if os.path.exists(candidate) else None


def validate_catalog(catalog_path, root, check_discovery=True):
    errors = []
    warnings = []

    if not os.path.isfile(catalog_path):
        return {
            "ok": False,
            "catalog": catalog_path,
            "root": root,
            "checks_count": 0,
            "errors": [f"MISSING_CATALOG: {catalog_path}"],
            "warnings": [],
        }

    try:
        with open(catalog_path, "r", encoding="utf-8") as f:
            data = json.load(f)
    except Exception as exc:
        return {
            "ok": False,
            "catalog": catalog_path,
            "root": root,
            "checks_count": 0,
            "errors": [f"INVALID_JSON: {exc}"],
            "warnings": [],
        }

    checks = data.get("checks")
    if not isinstance(checks, list) or len(checks) == 0:
        errors.append("EMPTY_OR_INVALID_CHECKS_LIST")
        checks = []

    seen_ids = set()
    catalog_tools = set()
    catalog_sources = set()

    for idx, entry in enumerate(checks):
        if not isinstance(entry, dict):
            errors.append(f"ENTRY_NOT_OBJECT[{idx}]")
            continue

        cid = entry.get("id", f"<index:{idx}>")
        for field in REQUIRED_FIELDS:
            if field not in entry:
                errors.append(f"MISSING_FIELD[{cid}]: {field}")
            elif field in LIST_FIELDS:
                if not isinstance(entry[field], list):
                    errors.append(f"BAD_TYPE[{cid}]: {field} must be list")
                elif field in NONEMPTY_LIST_FIELDS and len(entry[field]) == 0:
                    errors.append(f"EMPTY_FIELD[{cid}]: {field}")
            elif not _is_nonempty(entry[field]):
                errors.append(f"EMPTY_FIELD[{cid}]: {field}")

        if isinstance(cid, str) and cid.strip():
            if cid in seen_ids:
                errors.append(f"DUPLICATE_ID: {cid}")
            seen_ids.add(cid)

        src = entry.get("source")
        if isinstance(src, str) and src.strip():
            catalog_sources.add(src)

        tool = entry.get("tool")
        if isinstance(tool, str) and tool.strip():
            catalog_tools.add(tool)
            resolved = _resolve_tool(tool, root)
            if not resolved:
                errors.append(f"MISSING_TOOL[{cid}]: {tool}")
            elif tool not in BUILTIN_TOOLS:
                if entry.get("exec_required", True) and not os.access(resolved, os.X_OK):
                    errors.append(f"NON_EXECUTABLE_TOOL[{cid}]: {tool}")

        inputs = entry.get("inputs")
        if isinstance(inputs, list):
            for inp in inputs:
                if not isinstance(inp, str) or not inp.strip():
                    errors.append(f"INVALID_INPUT[{cid}]: {inp!r}")
                    continue
                if inp.startswith("<") or inp.startswith("/"):
                    continue
                inp_path = os.path.join(root, inp)
                if not os.path.exists(inp_path):
                    errors.append(f"MISSING_INPUT[{cid}]: {inp}")

    if check_discovery:
        exempt = set(data.get("exempt_scripts", []))
        discovered = []
        for pattern in ("scripts/test-*.py", "scripts/test-*.sh"):
            for full in sorted(glob.glob(os.path.join(root, pattern))):
                rel = os.path.relpath(full, root).replace(os.sep, "/")
                discovered.append(rel)
        for rel in discovered:
            if rel in exempt:
                continue
            if rel not in catalog_sources and rel not in catalog_tools:
                # Check if any entry references it in inputs
                found = any(
                    rel in (c.get("inputs") or [])
                    for c in checks
                    if isinstance(c, dict)
                )
                if not found:
                    errors.append(f"UNCATALOGUED_TEST_SCRIPT: {rel}")

    return {
        "ok": len(errors) == 0,
        "catalog": catalog_path,
        "root": root,
        "checks_count": len(checks),
        "unique_ids": len(seen_ids),
        "errors": errors,
        "warnings": warnings,
    }


def run_check(catalog_path, root, check_id):
    res = validate_catalog(catalog_path, root, check_discovery=False)
    if not res["ok"]:
        sys.stderr.write("CATALOG_VALIDATION_FAIL\n")
        for e in res["errors"]:
            sys.stderr.write(f"  - {e}\n")
        return 1
    with open(catalog_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    match = [c for c in data["checks"] if c.get("id") == check_id]
    if not match:
        sys.stderr.write(f"CHECK_NOT_FOUND: {check_id}\n")
        return 2
    entry = match[0]
    cmd = entry.get("command")
    if not cmd or not isinstance(cmd, list):
        sys.stderr.write(f"NO_RUNNABLE_CMD: {check_id}\n")
        return 2
    env = os.environ.copy()
    if entry.get("empty_env"):
        env = {"PATH": ""}
    proc = subprocess.run(cmd, cwd=root, env=env)
    return proc.returncode


def run_self_test():
    tmp = tempfile.mkdtemp(prefix="gs_catalog_selftest_")
    passed = 0
    failed = 0
    try:
        scripts_dir = os.path.join(tmp, "scripts")
        os.makedirs(scripts_dir)
        good_script = os.path.join(scripts_dir, "test-good.py")
        with open(good_script, "w", encoding="utf-8") as f:
            f.write("print('ok')\n")
        os.chmod(good_script, 0o755)

        def write_cat(obj, name="cat.json"):
            p = os.path.join(tmp, name)
            with open(p, "w", encoding="utf-8") as f:
                json.dump(obj, f)
            return p

        def make_entry(**overrides):
            e = {
                "id": "good-check",
                "source": "scripts/test-good.py",
                "tool": "scripts/test-good.py",
                "inputs": ["scripts/test-good.py"],
                "depends_on": [],
                "expected": {"exit_code": 0},
                "real_failures": ["regression in good-check"],
                "verified_at": "2026-12-26",
                "max_age_days": 30,
                "mandatory": True,
                "legacy_obligations": ["ci_obligation_integrity"],
                "command": ["python3", "scripts/test-good.py"],
                "status": "active",
            }
            e.update(overrides)
            return e

        def expect(name, res, want_ok):
            nonlocal passed, failed
            if res["ok"] == want_ok:
                passed += 1
            else:
                failed += 1
                sys.stderr.write(
                    f"SELFTEST_FAIL[{name}]: got ok={res['ok']} want={want_ok} errors={res['errors']}\n"
                )

        # 1. Clean catalog passes
        c1 = write_cat({"checks": [make_entry()]}, "c1.json")
        expect("clean", validate_catalog(c1, tmp), True)

        # 2. Missing tool fails closed
        c2 = write_cat({"checks": [make_entry(tool="scripts/nonexistent.elf")]}, "c2.json")
        expect("missing_tool", validate_catalog(c2, tmp), False)

        # 3. Duplicate ID fails closed
        c3 = write_cat({"checks": [make_entry(), make_entry()]}, "c3.json")
        expect("duplicate_id", validate_catalog(c3, tmp), False)

        # 4. Missing required field fails closed
        bad_entry = make_entry()
        del bad_entry["real_failures"]
        c4 = write_cat({"checks": [bad_entry]}, "c4.json")
        expect("missing_field", validate_catalog(c4, tmp), False)

        # 5. Missing input path fails closed
        c5 = write_cat({"checks": [make_entry(inputs=["scripts/stale-deleted.gs"])]}, "c5.json")
        expect("missing_input", validate_catalog(c5, tmp), False)

        # 6. Uncatalogued test script on disk fails closed
        orphan = os.path.join(scripts_dir, "test-orphan.py")
        with open(orphan, "w", encoding="utf-8") as f:
            f.write("print('orphan')\n")
        os.chmod(orphan, 0o755)
        expect("uncatalogued_script", validate_catalog(c1, tmp), False)
        os.remove(orphan)

        # 7. Missing catalog file fails closed
        expect("missing_catalog", validate_catalog(os.path.join(tmp, "absent.json"), tmp), False)

        # 8. Deterministic union merge preserves checks present only on either side
        base_m = {"checks": [make_entry(id="a-check"), make_entry(id="b-check")]}
        inc_m = {"checks": [make_entry(id="b-check"), make_entry(id="c-check")]}
        merged, stats = merge_catalog_data(base_m, inc_m, prefer_incoming=False, repair_paths=False)
        merged_ids = [c["id"] for c in merged["checks"]]
        if merged_ids == ["a-check", "b-check", "c-check"] and stats["added"] == 1:
            passed += 1
        else:
            failed += 1
            sys.stderr.write(f"SELFTEST_FAIL[union_merge]: got ids={merged_ids} stats={stats}\n")

        # 9. Path repair canonicalizes moved contract paths and relocates runtime binary to deps
        stale_entry = make_entry(
            id="moved-check",
            inputs=[
                "std/office_2048_contract.gs",
                "selfhost-pure-gs/bin/gs_driver_p3.elf",
                "scripts/test-good.py",
            ],
            depends_on=[],
        )
        repaired, n_rep = repair_entry_paths(stale_entry)
        if (
            n_rep == 2
            and "integration/e2e-contracts/office_2048_contract.gs" in repaired["inputs"]
            and "selfhost-pure-gs/bin/gs_driver_p3.elf" not in repaired["inputs"]
            and "selfhost-pure-gs/bin/gs_driver_p3.elf" in repaired.get("runtime_dependencies", [])
        ):
            passed += 1
        else:
            failed += 1
            sys.stderr.write(f"SELFTEST_FAIL[repair_paths]: n={n_rep} entry={repaired}\n")

        print(f"CATALOG_VALIDATOR_SELFTEST pass={passed} fail={failed}")
        return 0 if failed == 0 else 1
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    parser = argparse.ArgumentParser(description="Fail-closed mandatory CI catalog validator.")
    repo_default = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    parser.add_argument("--root", default=repo_default)
    parser.add_argument("--catalog", default=None)
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--no-discovery", action="store_true")
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--run-check", default=None)
    parser.add_argument("--merge-catalog", default=None, help="Union-merge checks from PATH into --catalog by id")
    parser.add_argument("--prefer-incoming", action="store_true", help="When merging, let incoming override matching id")
    parser.add_argument("--repair-moved-inputs", action="store_true", help="Canonicalize relocated inputs and runtime binary deps")
    parser.add_argument("--write-out", default=None, help="Write merged/repaired catalog atomically to PATH")
    parser.add_argument("--lock", default=None, help="Optional flock path used during --write-out")
    args = parser.parse_args()

    if args.self_test:
        sys.exit(run_self_test())

    catalog = args.catalog or os.path.join(args.root, "ci", "mandatory-checks.json")
    if args.merge_catalog or args.repair_moved_inputs:
        with open(catalog, "r", encoding="utf-8") as f:
            base_data = json.load(f)
        if args.merge_catalog:
            with open(args.merge_catalog, "r", encoding="utf-8") as f:
                inc_data = json.load(f)
        else:
            inc_data = {"checks": []}
        merged, stats = merge_catalog_data(
            base_data,
            inc_data,
            prefer_incoming=args.prefer_incoming,
            repair_paths=args.repair_moved_inputs or bool(args.merge_catalog),
        )
        out_path = args.write_out or catalog
        atomic_write_json(out_path, merged, lock_path=args.lock)
        print(
            f"MANDATORY_CATALOG_MERGED total={stats['total']} added={stats['added']} repairs={stats['repairs']} out={out_path}"
        )
        res = validate_catalog(out_path, args.root, check_discovery=not args.no_discovery)
        if args.json:
            print(json.dumps(res, indent=2))
        elif not res["ok"]:
            print(
                f"MANDATORY_CATALOG_FAIL checks={res['checks_count']} errors={len(res['errors'])}",
                file=sys.stderr,
            )
            for err in res["errors"]:
                print(f"  - {err}", file=sys.stderr)
        sys.exit(0 if res["ok"] else 1)

    if args.run_check:
        sys.exit(run_check(catalog, args.root, args.run_check))

    res = validate_catalog(catalog, args.root, check_discovery=not args.no_discovery)
    if args.json:
        print(json.dumps(res, indent=2))
    else:
        if res["ok"]:
            print(
                f"MANDATORY_CATALOG_OK checks={res['checks_count']} unique_ids={res['unique_ids']}"
            )
        else:
            print(
                f"MANDATORY_CATALOG_FAIL checks={res['checks_count']} errors={len(res['errors'])}",
                file=sys.stderr,
            )
            for err in res["errors"]:
                print(f"  - {err}", file=sys.stderr)
    sys.exit(0 if res["ok"] else 1)


if __name__ == "__main__":
    main()
