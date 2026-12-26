#!/usr/bin/env python3
"""Canonical GS Control-Plane CLI & Semantic Impact Engine.

Thin, deterministic, zero-duplication orchestration over existing GS engines:
  - scripts/gs-symbol-store.py (SymbolStoreClient read-only overlay via --store)
  - scripts/test-cross-module-mutations.py (--list-domains / --domain / --changed-files)
  - ci/mandatory-checks.json (maps impacted files -> minimal mandatory check IDs)
  - gs.projects.jsonl & ci/platform-capabilities.json (fail-closed pre-build capability contract)
  - scripts/verify-mandatory-catalog.py (catalog verification)
  - scripts/gs-target-emit.py (multi-target build routing)

Features:
  - Content-addressed .gs graph cache (.gs-cache/impact-graph/graph-v1.json)
    with stat+size+mtime_ns invalidation and fail-closed SHA-256 tamper detection (rc=4).
  - Smart `verify --changed-files` / `--diff <rev>` computing transitive impacted files,
    minimal mutation_domains, mandatory_checks, and platform invariants.
  - Pre-build capability contract check for `build --target <t> --project <id>` (fail-closed rc=3).

Subcommands:
  graph    Build & summarize deterministic .gs symbol/dependency graph (cached).
  query    Look up symbol definition(s), direct callers, and direct callees.
  impact   Compute transitive blast radius + minimal mutation domains & CI checks.
  verify   Route minimal catalog/mutation verification (supports --symbol, --changed-files, --diff, --dry-run).
  build    Validate project/target capability contract & route to scripts/gs-target-emit.py.
  evolve   Emit read-only evolution plan & safe landing command for a symbol/file.
  handoff  Emit deterministic machine-readable handoff card (JSON or text).
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import os
import re
import subprocess
import sys
from collections import deque
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
SCRIPTS_DIR = Path(__file__).resolve().parent
CATALOG_PATH = REPO_ROOT / "ci" / "mandatory-checks.json"
PASSPORT_PATH = REPO_ROOT / "gs.projects.jsonl"
CAPS_PATH = REPO_ROOT / "ci" / "platform-capabilities.json"
DEFAULT_CACHE_DIR = REPO_ROOT / ".gs-cache" / "impact-graph"
CACHE_SCHEMA = "gs-impact-cache/v1"
CACHE_FILENAME = "graph-v1.json"

MUTATIONS_SCRIPT = SCRIPTS_DIR / "test-cross-module-mutations.py"
VERIFY_CATALOG_SCRIPT = SCRIPTS_DIR / "verify-mandatory-catalog.py"
TARGET_EMIT_SCRIPT = SCRIPTS_DIR / "gs-target-emit.py"
SYMSTORE_SCRIPT = SCRIPTS_DIR / "gs-symbol-store.py"
LAND_CATALOG_SCRIPT = SCRIPTS_DIR / "gs-land-catalog.sh"

DEFAULT_CORPUS_DIRS = (
    "std",
    "tools/gs-symbol-store",
    "integration/e2e-contracts",
    "examples",
)

SKIP_DIRS = {
    ".git",
    ".gs-cache",
    "__pycache__",
    "node_modules",
    ".venv",
    "venv",
    "tmp",
}

SYM_DEF_RE = re.compile(
    r"^\s*(?:pub\s+)?(fn|func|struct|enum|record|type|const|law|machine|topology)\s+"
    r"([A-Za-z_][A-Za-z0-9_]*)\s*(\(([^)]*)\))?"
)
IMPORT_RE = re.compile(
    r'^\s*(?:import|use|include)\s+(?:"([^"]+)"|\'([^\']+)\'|([A-Za-z0-9_./-]+))'
)
IDENT_RE = re.compile(r"\b([A-Za-z_][A-Za-z0-9_]*)\b")
KW_IGNORE = {
    "if", "else", "while", "for", "return", "let", "var", "const", "fn", "func",
    "match", "enum", "struct", "record", "type", "import", "use", "include",
    "pub", "true", "false", "null", "int", "u8", "u16", "u32", "u64", "i32",
    "i64", "bool", "str", "byte", "bytes", "law", "machine", "topology", "in",
    "as", "is", "and", "or", "not", "break", "continue", "mut", "ref",
}

VALID_EMIT_TARGETS = (
    "x86_64-linux-elf64",
    "aarch64-linux-elf64",
    "wasm32-mvp",
    "all",
)

# Maps project passport capability tokens -> ci/platform-capabilities.json keys.
# None means universally supported on every target (pure scalar compute).
CAP_ALIAS_MAP: dict[str, str | None] = {
    "compute": None,
    "clock": "timers_time",
    "timers_time": "timers_time",
    "fs_ro": "storage",
    "storage_cas": "storage",
    "storage": "storage",
    "net_tcp": "network",
    "network": "network",
    "graphics": "graphics",
    "audio": "audio",
    "input": "input",
    "effects": "effects",
    "concurrency": "concurrency",
    "frame_abi_signed_i64": "frame_abi_signed_i64",
    "linear_memory": "linear_memory",
    "io_framed": "io_framed",
}


class ControlPlaneError(Exception):
    def __init__(self, code: int, error: str, detail: str = "") -> None:
        super().__init__(detail or error)
        self.code = code
        self.error = error
        self.detail = detail


def _err_json(code: int, error: str, detail: str = "") -> int:
    payload: dict[str, Any] = {"ok": False, "code": code, "error": error}
    if detail:
        payload["detail"] = detail
    sys.stderr.write(json.dumps(payload, sort_keys=True) + "\n")
    return code


def _rel_posix(path: Path, base: Path) -> str:
    try:
        return path.resolve().relative_to(base.resolve()).as_posix()
    except ValueError:
        return path.resolve().as_posix()


def _canonical_json_bytes(obj: Any) -> bytes:
    return json.dumps(obj, sort_keys=True, separators=(",", ":")).encode("utf-8")


def _strip_comments_and_strings(line: str) -> str:
    out = re.sub(r'"(?:\\.|[^"\\])*"', '""', line)
    idx = out.find("//")
    if idx != -1:
        out = out[:idx]
    return out


def _collect_gs_files(repo_root: Path, corpus_dirs: list[str] | None) -> list[Path]:
    roots: list[Path] = []
    if corpus_dirs:
        for item in corpus_dirs:
            p = Path(item)
            if not p.is_absolute():
                p = repo_root / p
            if not p.exists():
                raise ControlPlaneError(2, "MISSING_CORPUS_PATH", f"path does not exist: {item}")
            roots.append(p)
    else:
        for rel in DEFAULT_CORPUS_DIRS:
            p = repo_root / rel
            if p.exists():
                roots.append(p)
        if not roots:
            raise ControlPlaneError(2, "EMPTY_CORPUS", "no default .gs corpus directories found")

    files: set[Path] = set()
    for r in roots:
        if r.is_file():
            if r.suffix == ".gs":
                files.add(r.resolve())
            continue
        for dirpath, dirnames, filenames in os.walk(r):
            dirnames[:] = sorted(d for d in dirnames if d not in SKIP_DIRS)
            for fn in sorted(filenames):
                if fn.endswith(".gs"):
                    files.add((Path(dirpath) / fn).resolve())
    return sorted(files, key=lambda p: _rel_posix(p, repo_root))


def _corpus_stat_digest(files: list[Path], repo_root: Path, corpus_dirs: list[str] | None) -> str:
    entries: list[list[Any]] = []
    for f in files:
        try:
            st = f.stat()
        except OSError as exc:
            raise ControlPlaneError(2, "STAT_ERROR", f"{f}: {exc}") from exc
        entries.append([_rel_posix(f, repo_root), st.st_size, st.st_mtime_ns])
    manifest = {
        "corpus_dirs": sorted(corpus_dirs) if corpus_dirs else list(DEFAULT_CORPUS_DIRS),
        "files": entries,
    }
    return hashlib.sha256(_canonical_json_bytes(manifest)).hexdigest()


def _resolve_import_file(raw: str, current_file: Path, repo_root: Path, file_set: set[str]) -> str | None:
    cand_paths = []
    raw_clean = raw.strip()
    if raw_clean.endswith(".gs"):
        cand_paths.append(current_file.parent / raw_clean)
        cand_paths.append(repo_root / raw_clean)
    else:
        cand_paths.append(current_file.parent / f"{raw_clean}.gs")
        cand_paths.append(repo_root / f"{raw_clean}.gs")
        cand_paths.append(repo_root / "std" / f"{raw_clean}.gs")
    for cp in cand_paths:
        rel = _rel_posix(cp, repo_root)
        if rel in file_set:
            return rel
    return None


def _build_graph_uncached(files: list[Path], repo_root: Path) -> dict[str, Any]:
    file_rels = [_rel_posix(f, repo_root) for f in files]
    file_set = set(file_rels)

    symbols: dict[str, list[dict[str, Any]]] = {}
    file_symbols: dict[str, list[str]] = {rel: [] for rel in file_rels}
    file_imports: dict[str, list[str]] = {rel: [] for rel in file_rels}
    parsed_texts: dict[str, list[str]] = {}

    for fpath, rel in zip(files, file_rels):
        try:
            text = fpath.read_text(encoding="utf-8", errors="replace")
        except OSError as exc:
            raise ControlPlaneError(2, "READ_ERROR", f"{rel}: {exc}") from exc
        lines = text.splitlines()
        parsed_texts[rel] = lines

        imp_set: set[str] = set()
        for lineno, line in enumerate(lines, start=1):
            m_imp = IMPORT_RE.match(line)
            if m_imp:
                raw_imp = m_imp.group(1) or m_imp.group(2) or m_imp.group(3)
                target = _resolve_import_file(raw_imp, fpath, repo_root, file_set)
                if target and target != rel:
                    imp_set.add(target)

            m_sym = SYM_DEF_RE.match(line)
            if m_sym:
                kind = m_sym.group(1)
                name = m_sym.group(2)
                params_raw = m_sym.group(4)
                arity = None
                if m_sym.group(3) is not None:
                    p_str = (params_raw or "").strip()
                    arity = 0 if not p_str else len([p for p in p_str.split(",") if p.strip()])
                entry = {
                    "name": name,
                    "kind": kind,
                    "file": rel,
                    "line": lineno,
                    "arity": arity,
                }
                symbols.setdefault(name, []).append(entry)
                if name not in file_symbols[rel]:
                    file_symbols[rel].append(name)

        file_imports[rel] = sorted(imp_set)
        file_symbols[rel].sort()

    for name in symbols:
        symbols[name].sort(key=lambda e: (e["file"], e["line"], e["kind"]))

    known_names = set(symbols.keys())
    sym_callees: dict[str, set[str]] = {n: set() for n in known_names}
    sym_callers: dict[str, set[str]] = {n: set() for n in known_names}
    file_deps: dict[str, set[str]] = {rel: set(file_imports[rel]) for rel in file_rels}
    file_rdeps: dict[str, set[str]] = {rel: set() for rel in file_rels}

    for rel in file_rels:
        lines = parsed_texts[rel]
        defs_in_file: list[tuple[int, str]] = []
        for lineno, line in enumerate(lines, start=1):
            m_sym = SYM_DEF_RE.match(line)
            if m_sym:
                defs_in_file.append((lineno, m_sym.group(2)))

        if defs_in_file:
            for idx, (start_ln, owner) in enumerate(defs_in_file):
                end_ln = defs_in_file[idx + 1][0] - 1 if idx + 1 < len(defs_in_file) else len(lines)
                for ln in range(start_ln - 1, end_ln):
                    cleaned = _strip_comments_and_strings(lines[ln])
                    for tok in IDENT_RE.findall(cleaned):
                        if tok == owner or tok in KW_IGNORE or tok not in known_names:
                            continue
                        sym_callees[owner].add(tok)
                        sym_callers[tok].add(owner)
                        for target_def in symbols[tok]:
                            tf = target_def["file"]
                            if tf != rel:
                                file_deps[rel].add(tf)
        else:
            for line in lines:
                cleaned = _strip_comments_and_strings(line)
                for tok in IDENT_RE.findall(cleaned):
                    if tok in KW_IGNORE or tok not in known_names:
                        continue
                    for target_def in symbols[tok]:
                        tf = target_def["file"]
                        if tf != rel:
                            file_deps[rel].add(tf)

    for src, dsts in file_deps.items():
        for dst in dsts:
            file_rdeps.setdefault(dst, set()).add(src)

    edge_count = sum(len(v) for v in sym_callees.values())
    file_edge_count = sum(len(v) for v in file_deps.values())

    canonical_digest_obj = {
        "files": file_rels,
        "symbols": {k: symbols[k] for k in sorted(symbols)},
        "sym_callees": {k: sorted(sym_callees[k]) for k in sorted(sym_callees) if sym_callees[k]},
        "file_deps": {k: sorted(file_deps[k]) for k in sorted(file_deps) if file_deps[k]},
    }
    graph_hash = hashlib.sha256(_canonical_json_bytes(canonical_digest_obj)).hexdigest()

    return {
        "graph_hash": graph_hash,
        "files": file_rels,
        "file_count": len(file_rels),
        "symbol_count": len(symbols),
        "definition_count": sum(len(v) for v in symbols.values()),
        "sym_edge_count": edge_count,
        "file_edge_count": file_edge_count,
        "symbols": {k: symbols[k] for k in sorted(symbols)},
        "file_symbols": {k: file_symbols[k] for k in sorted(file_symbols)},
        "sym_callees": {k: sorted(sym_callees[k]) for k in sorted(sym_callees)},
        "sym_callers": {k: sorted(sym_callers[k]) for k in sorted(sym_callers)},
        "file_deps": {k: sorted(file_deps[k]) for k in sorted(file_deps)},
        "file_rdeps": {k: sorted(file_rdeps.get(k, set())) for k in sorted(file_rels)},
    }


def _cache_file_path(cache_dir: str | None) -> Path:
    base = Path(cache_dir) if cache_dir else DEFAULT_CACHE_DIR
    return base / CACHE_FILENAME


def _write_cache_atomic(cache_path: Path, stat_digest: str, graph: dict[str, Any]) -> None:
    payload_sha = hashlib.sha256(_canonical_json_bytes(graph)).hexdigest()
    wrapper = {
        "schema": CACHE_SCHEMA,
        "stat_digest": stat_digest,
        "graph_hash": graph["graph_hash"],
        "payload_sha256": payload_sha,
        "graph": graph,
    }
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = cache_path.with_suffix(f".tmp.{os.getpid()}")
    tmp_path.write_text(json.dumps(wrapper, sort_keys=True, separators=(",", ":")), encoding="utf-8")
    os.replace(tmp_path, cache_path)


def _read_cache_verified(cache_path: Path, expected_stat_digest: str) -> dict[str, Any] | None:
    if not cache_path.is_file():
        return None
    try:
        raw = cache_path.read_text(encoding="utf-8")
        wrapper = json.loads(raw)
    except (OSError, json.JSONDecodeError) as exc:
        raise ControlPlaneError(4, "CACHE_TAMPERED", f"corrupt cache file {cache_path}: {exc}") from exc

    if not isinstance(wrapper, dict) or wrapper.get("schema") != CACHE_SCHEMA:
        raise ControlPlaneError(4, "CACHE_TAMPERED", f"invalid cache schema in {cache_path}")

    graph = wrapper.get("graph")
    payload_sha = wrapper.get("payload_sha256")
    cached_gh = wrapper.get("graph_hash")
    if not isinstance(graph, dict) or not isinstance(payload_sha, str) or not isinstance(cached_gh, str):
        raise ControlPlaneError(4, "CACHE_TAMPERED", f"missing integrity fields in {cache_path}")

    actual_sha = hashlib.sha256(_canonical_json_bytes(graph)).hexdigest()
    if actual_sha != payload_sha or graph.get("graph_hash") != cached_gh:
        raise ControlPlaneError(
            4,
            "CACHE_TAMPERED",
            f"sha256 mismatch in {cache_path}: expected={payload_sha[:12]} got={actual_sha[:12]}",
        )

    if wrapper.get("stat_digest") != expected_stat_digest:
        return None
    return graph


def build_graph(
    repo_root: Path = REPO_ROOT,
    corpus_dirs: list[str] | None = None,
    use_cache: bool = True,
    cache_dir: str | None = None,
) -> tuple[dict[str, Any], str]:
    files = _collect_gs_files(repo_root, corpus_dirs)
    if not use_cache:
        return _build_graph_uncached(files, repo_root), "disabled"

    stat_digest = _corpus_stat_digest(files, repo_root, corpus_dirs)
    cpath = _cache_file_path(cache_dir)
    cached = _read_cache_verified(cpath, stat_digest)
    if cached is not None:
        return cached, "hit"

    graph = _build_graph_uncached(files, repo_root)
    try:
        _write_cache_atomic(cpath, stat_digest, graph)
    except OSError:
        # Read-only filesystem fallback: still return verified graph.
        return graph, "miss_unwritable"
    return graph, "miss"


def _read_text_or_git_origin(path: Path, rel_path: str) -> str:
    if path.is_file():
        return path.read_text(encoding="utf-8")
    proc = subprocess.run(
        ["git", "show", f"origin/main:{rel_path}"],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode == 0:
        return proc.stdout
    raise ControlPlaneError(2, "MISSING_CONTRACT_FILE", f"missing both working tree and origin/main:{rel_path}")


def _load_mutation_domains() -> dict[str, list[str]]:
    if not MUTATIONS_SCRIPT.is_file():
        return {}
    proc = subprocess.run(
        [sys.executable, str(MUTATIONS_SCRIPT), "--list-domains"],
        capture_output=True,
        text=True,
        check=False,
        timeout=15,
    )
    if proc.returncode != 0:
        return {}
    domains: dict[str, list[str]] = {}
    for line in proc.stdout.splitlines():
        parts = line.split(None, 2)
        if len(parts) < 3 or parts[0] == "TOTAL":
            continue
        dm = parts[0]
        targets = [t.strip() for t in parts[2].split(",") if t.strip()]
        domains[dm] = sorted(targets)
    return dict(sorted(domains.items()))


def _load_catalog() -> dict[str, Any]:
    if not CATALOG_PATH.is_file():
        return {"checks": []}
    return json.loads(CATALOG_PATH.read_text(encoding="utf-8"))


def _load_projects_passport() -> dict[str, dict[str, Any]]:
    text = _read_text_or_git_origin(PASSPORT_PATH, "gs.projects.jsonl")
    projects: dict[str, dict[str, Any]] = {}
    for line in text.splitlines():
        s = line.strip()
        if not s:
            continue
        row = json.loads(s)
        pid = row.get("id")
        if pid:
            projects[pid] = row
    return projects


def _load_platform_capabilities() -> dict[str, Any]:
    text = _read_text_or_git_origin(CAPS_PATH, "ci/platform-capabilities.json")
    return json.loads(text)


def _check_project_target_contract(project_id: str, target: str) -> dict[str, Any]:
    caps_doc = _load_platform_capabilities()
    targets_map = caps_doc.get("targets", {})
    caps_map = caps_doc.get("capabilities", {})

    if target == "all":
        raise ControlPlaneError(
            3,
            "CAP_PLANNED_NOT_IMPLEMENTED",
            "project contract check requires a concrete target, not 'all'",
        )
    if target not in targets_map:
        raise ControlPlaneError(2, "INVALID_TARGET", f"unknown target in platform-capabilities.json: {target}")

    t_info = targets_map[target]
    if t_info.get("emitter_status") == "planned" or not t_info.get("exec_verified", False):
        raise ControlPlaneError(
            3,
            "CAP_PLANNED_NOT_IMPLEMENTED",
            f"target {target} is not exec-verified (emitter_status={t_info.get('emitter_status')})",
        )

    projects = _load_projects_passport()
    if project_id not in projects:
        raise ControlPlaneError(2, "PROJECT_UNKNOWN", f"project '{project_id}' not found in gs.projects.jsonl")

    proj = projects[project_id]
    proj_targets = proj.get("targets", {})
    proj_target_status = proj_targets.get(target)
    if proj_target_status is None:
        raise ControlPlaneError(
            3,
            "CAP_UNSUPPORTED_ON_TARGET",
            f"project '{project_id}' does not declare support for target '{target}'",
        )

    partial_ack = set(proj.get("partial_ack", []))
    checked_caps: list[dict[str, str]] = []
    for raw_cap in proj.get("capabilities", []):
        mapped = CAP_ALIAS_MAP.get(raw_cap, "__UNKNOWN__")
        if mapped == "__UNKNOWN__":
            raise ControlPlaneError(
                3,
                "CAP_UNKNOWN",
                f"capability '{raw_cap}' required by project '{project_id}' is not mapped in platform-capabilities.json",
            )
        if mapped is None:
            checked_caps.append({"capability": raw_cap, "mapped": "compute", "status": "supported"})
            continue
        cap_entry = caps_map.get(mapped)
        if not isinstance(cap_entry, dict):
            raise ControlPlaneError(3, "CAP_UNKNOWN", f"capability '{mapped}' missing from platform-capabilities.json")
        support = cap_entry.get("support", {}).get(target, "unsupported")
        if support == "supported":
            checked_caps.append({"capability": raw_cap, "mapped": mapped, "status": "supported"})
            continue
        if support == "partial":
            if raw_cap in partial_ack or mapped in partial_ack:
                checked_caps.append({"capability": raw_cap, "mapped": mapped, "status": "partial_acked"})
                continue
            raise ControlPlaneError(
                3,
                "CAP_PARTIAL_CONTRACT_REQUIRED",
                f"project '{project_id}' uses '{raw_cap}' ({mapped}) which is partial on '{target}' without partial_ack",
            )
        if support == "planned":
            raise ControlPlaneError(
                3,
                "CAP_PLANNED_NOT_IMPLEMENTED",
                f"project '{project_id}' requires '{raw_cap}' ({mapped}), planned on '{target}'",
            )
        raise ControlPlaneError(
            3,
            "CAP_UNSUPPORTED_ON_TARGET",
            f"project '{project_id}' requires '{raw_cap}' ({mapped}), unsupported on '{target}'",
        )

    return {
        "project": project_id,
        "target": target,
        "project_target_status": proj_target_status,
        "source": proj.get("source"),
        "entry_fn": proj.get("entry_fn"),
        "capabilities_checked": checked_caps,
    }


def _map_files_to_domains_and_checks(impacted_files: list[str]) -> tuple[list[str], list[str], list[str]]:
    file_set = set(impacted_files)
    file_basenames = {Path(f).name for f in impacted_files}

    domains = _load_mutation_domains()
    matched_domains: set[str] = set()
    for dm, targets in domains.items():
        for t in targets:
            if t in file_set or Path(t).name in file_basenames:
                matched_domains.add(dm)

    catalog = _load_catalog()
    matched_checks: set[str] = set()
    for chk in catalog.get("checks", []):
        cid = chk.get("id")
        if not cid:
            continue
        candidates = list(chk.get("inputs", []))
        src = chk.get("source")
        if src:
            candidates.append(src)
        for c in candidates:
            c_norm = c.replace("\\", "/")
            if c_norm in file_set or any(
                f == c_norm or f.startswith(c_norm.rstrip("/") + "/")
                for f in file_set
            ):
                matched_checks.add(cid)
                break

    invariants: list[str] = ["mandatory-catalog-integrity"]
    if matched_domains:
        invariants.append("cross-module-mutation-kill")
    if any(f.startswith(("std/", "tools/")) or f == "scripts/gs" for f in file_set):
        invariants.append("zero-libc-purity")
    if any(f == "gs.projects.jsonl" or f.startswith("apps/pure-gs/") for f in file_set):
        invariants.append("project-passport-contract")
    if "ci/platform-capabilities.json" in file_set:
        invariants.append("capability-fail-closed-contract")

    return sorted(matched_domains), sorted(matched_checks), sorted(set(invariants))


def _read_store_overlay(store_path: str) -> dict[str, Any]:
    p = Path(store_path)
    if not p.exists():
        raise ControlPlaneError(2, "MISSING_STORE", f"symbol store does not exist: {store_path}")
    if not SYMSTORE_SCRIPT.is_file():
        raise ControlPlaneError(2, "MISSING_SYMSTORE_SCRIPT", str(SYMSTORE_SCRIPT))

    spec = importlib.util.spec_from_file_location("gs_symbol_store_dyn", str(SYMSTORE_SCRIPT))
    if spec is None or spec.loader is None:
        raise ControlPlaneError(2, "SYMSTORE_LOAD_ERROR", "failed to load gs-symbol-store.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)

    try:
        if hasattr(mod, "SymbolStoreClient"):
            client = mod.SymbolStoreClient(str(p))
            root_info = client.query_root()
            health_info = client.health() if hasattr(client, "health") else None
            return {
                "mode": "SymbolStoreClient",
                "store": str(p),
                "root": root_info,
                "health": health_info,
            }
        root_info = mod.cmd_query(str(p), want_root=True)
        return {
            "mode": "cmd_query",
            "store": str(p),
            "root": root_info,
            "health": None,
        }
    except Exception as exc:
        raise ControlPlaneError(3, "STORE_ERROR", str(exc)) from exc


def _bfs(adj: dict[str, list[str]], start: str, max_depth: int | None = None) -> tuple[dict[str, int], list[str]]:
    distances: dict[str, int] = {start: 0}
    cycles: set[str] = set()
    q: deque[str] = deque([start])
    while q:
        cur = q.popleft()
        d = distances[cur]
        if max_depth is not None and d >= max_depth:
            continue
        for nxt in adj.get(cur, []):
            if nxt == start:
                cycles.add(f"{cur}->{nxt}")
                continue
            if nxt not in distances:
                distances[nxt] = d + 1
                q.append(nxt)
    distances.pop(start, None)
    return dict(sorted(distances.items(), key=lambda kv: (kv[1], kv[0]))), sorted(cycles)


def _compute_impact(graph: dict[str, Any], symbol: str, max_depth: int | None = None) -> dict[str, Any]:
    if symbol not in graph["symbols"]:
        raise ControlPlaneError(2, "UNKNOWN_SYMBOL", f"symbol not found in corpus: {symbol}")

    defs = graph["symbols"][symbol]
    def_files = sorted({d["file"] for d in defs})

    rev_dists, rev_cycles = _bfs(graph["sym_callers"], symbol, max_depth=max_depth)
    fwd_dists, fwd_cycles = _bfs(graph["sym_callees"], symbol, max_depth=max_depth)

    impacted_files_set = set(def_files)
    for dep_sym in rev_dists:
        for d in graph["symbols"].get(dep_sym, []):
            impacted_files_set.add(d["file"])
    for df in def_files:
        for rdep in graph["file_rdeps"].get(df, []):
            impacted_files_set.add(rdep)

    impacted_files = sorted(impacted_files_set)
    mutation_domains, mandatory_checks, invariants = _map_files_to_domains_and_checks(impacted_files)

    rec_cmds: list[str] = []
    if mutation_domains:
        rec_cmds.append(
            f"python3 scripts/test-cross-module-mutations.py --domain {','.join(mutation_domains)}"
        )
    rec_cmds.append("python3 scripts/verify-mandatory-catalog.py --no-discovery")

    return {
        "ok": True,
        "symbol": symbol,
        "definitions": defs,
        "definition_files": def_files,
        "dependent_symbols": list(rev_dists.keys()),
        "dependent_distances": rev_dists,
        "callee_symbols": list(fwd_dists.keys()),
        "callee_distances": fwd_dists,
        "impacted_files": impacted_files,
        "mutation_domains": mutation_domains,
        "mandatory_checks": mandatory_checks,
        "invariants": invariants,
        "cycles": sorted(set(rev_cycles + fwd_cycles)),
        "graph_hash": graph["graph_hash"],
        "recommended_commands": rec_cmds,
    }


def _changed_files_from_diff(rev: str) -> list[str]:
    proc = subprocess.run(
        ["git", "diff", "--name-only", rev],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode != 0:
        raise ControlPlaneError(2, "GIT_DIFF_ERROR", proc.stderr.strip() or f"git diff failed for {rev}")
    return sorted({line.strip().replace("\\", "/") for line in proc.stdout.splitlines() if line.strip()})


def _expand_changed_files_impact(graph: dict[str, Any], seed_files: list[str], max_depth: int | None = None) -> list[str]:
    impacted: set[str] = set()
    for raw in seed_files:
        norm = raw.strip().replace("\\", "/")
        if norm.startswith("./"):
            norm = norm[2:]
        if not norm:
            continue
        impacted.add(norm)
        for rdep in graph["file_rdeps"].get(norm, []):
            impacted.add(rdep)
        for sym in graph["file_symbols"].get(norm, []):
            rev_dists, _ = _bfs(graph["sym_callers"], sym, max_depth=max_depth)
            for dep_sym in rev_dists:
                for d in graph["symbols"].get(dep_sym, []):
                    impacted.add(d["file"])
    return sorted(impacted)


def _git_head_sha() -> str:
    proc = subprocess.run(
        ["git", "rev-parse", "HEAD"],
        cwd=str(REPO_ROOT),
        capture_output=True,
        text=True,
        check=False,
    )
    return proc.stdout.strip() if proc.returncode == 0 else "unknown"


def _emit(obj: dict[str, Any], as_json: bool = True, text_lines: list[str] | None = None) -> int:
    if as_json or text_lines is None:
        print(json.dumps(obj, sort_keys=True, indent=2))
    else:
        for line in text_lines:
            print(line)
    return 0


def cmd_graph(args: argparse.Namespace) -> int:
    graph, cache_status = build_graph(
        REPO_ROOT, args.corpus, use_cache=not args.no_cache, cache_dir=args.cache_dir
    )
    top_hubs = sorted(
        (
            {
                "symbol": sym,
                "callers": len(graph["sym_callers"][sym]),
                "callees": len(graph["sym_callees"][sym]),
            }
            for sym in graph["symbols"]
        ),
        key=lambda x: (-x["callers"], -x["callees"], x["symbol"]),
    )[:10]

    payload: dict[str, Any] = {
        "ok": True,
        "graph_hash": graph["graph_hash"],
        "cache_status": cache_status,
        "file_count": graph["file_count"],
        "symbol_count": graph["symbol_count"],
        "definition_count": graph["definition_count"],
        "sym_edge_count": graph["sym_edge_count"],
        "file_edge_count": graph["file_edge_count"],
        "top_hubs": top_hubs,
    }
    if args.file:
        rel = _rel_posix(Path(args.file) if Path(args.file).is_absolute() else REPO_ROOT / args.file, REPO_ROOT)
        if rel not in graph["file_symbols"]:
            raise ControlPlaneError(2, "UNKNOWN_FILE", f"file not in corpus: {rel}")
        payload["file"] = rel
        payload["file_symbols"] = graph["file_symbols"][rel]
        payload["file_deps"] = graph["file_deps"][rel]
        payload["file_rdeps"] = graph["file_rdeps"][rel]
    if args.store:
        payload["store"] = _read_store_overlay(args.store)

    text = [
        f"GS_GRAPH=OK hash={payload['graph_hash'][:16]} cache={cache_status} "
        f"files={payload['file_count']} symbols={payload['symbol_count']} edges={payload['sym_edge_count']}"
    ]
    return _emit(payload, as_json=args.json, text_lines=text)


def cmd_query(args: argparse.Namespace) -> int:
    graph, cache_status = build_graph(
        REPO_ROOT, args.corpus, use_cache=not args.no_cache, cache_dir=args.cache_dir
    )
    sym = args.symbol
    if sym not in graph["symbols"]:
        raise ControlPlaneError(2, "UNKNOWN_SYMBOL", f"symbol not found in corpus: {sym}")
    payload: dict[str, Any] = {
        "ok": True,
        "symbol": sym,
        "cache_status": cache_status,
        "definitions": graph["symbols"][sym],
        "direct_callers": graph["sym_callers"][sym],
        "direct_callees": graph["sym_callees"][sym],
        "graph_hash": graph["graph_hash"],
    }
    if args.store:
        payload["store"] = _read_store_overlay(args.store)
    text = [
        f"GS_QUERY=OK symbol={sym} cache={cache_status} defs={len(payload['definitions'])} "
        f"callers={len(payload['direct_callers'])} callees={len(payload['direct_callees'])}"
    ]
    return _emit(payload, as_json=args.json, text_lines=text)


def cmd_impact(args: argparse.Namespace) -> int:
    graph, cache_status = build_graph(
        REPO_ROOT, args.corpus, use_cache=not args.no_cache, cache_dir=args.cache_dir
    )
    payload = _compute_impact(graph, args.symbol, max_depth=args.max_depth)
    payload["cache_status"] = cache_status
    if args.store:
        payload["store"] = _read_store_overlay(args.store)
    text = [
        f"GS_IMPACT=OK symbol={args.symbol} cache={cache_status} deps={len(payload['dependent_symbols'])} "
        f"files={len(payload['impacted_files'])} "
        f"domains={','.join(payload['mutation_domains']) or 'none'} "
        f"checks={len(payload['mandatory_checks'])}"
    ]
    return _emit(payload, as_json=args.json, text_lines=text)


def cmd_verify(args: argparse.Namespace) -> int:
    plan: list[list[str]] = []
    domains: set[str] = set(args.domain or [])
    mandatory_checks: set[str] = set()
    invariants: set[str] = {"mandatory-catalog-integrity"}
    impacted_files: list[str] = []
    seed_files: list[str] = list(args.changed_files or [])
    cache_status = "disabled"

    if args.diff:
        seed_files.extend(_changed_files_from_diff(args.diff))

    if args.symbol or seed_files:
        graph, cache_status = build_graph(
            REPO_ROOT, args.corpus, use_cache=not args.no_cache, cache_dir=args.cache_dir
        )
        if args.symbol:
            imp = _compute_impact(graph, args.symbol, max_depth=args.max_depth)
            domains.update(imp["mutation_domains"])
            mandatory_checks.update(imp["mandatory_checks"])
            invariants.update(imp["invariants"])
            impacted_files = sorted(set(impacted_files) | set(imp["impacted_files"]))
        if seed_files:
            expanded = _expand_changed_files_impact(graph, seed_files, max_depth=args.max_depth)
            impacted_files = sorted(set(impacted_files) | set(expanded))
            d2, c2, inv2 = _map_files_to_domains_and_checks(impacted_files)
            domains.update(d2)
            mandatory_checks.update(c2)
            invariants.update(inv2)

    sorted_domains = sorted(domains)
    cat_cmd = [sys.executable, str(VERIFY_CATALOG_SCRIPT)]
    if not args.discovery:
        cat_cmd.append("--no-discovery")
    plan.append(cat_cmd)

    if sorted_domains:
        plan.append([sys.executable, str(MUTATIONS_SCRIPT), "--domain", ",".join(sorted_domains)])
    elif seed_files:
        plan.append([sys.executable, str(MUTATIONS_SCRIPT), "--changed-files", *sorted(set(seed_files))])

    if args.dry_run:
        payload = {
            "ok": True,
            "mode": "dry-run",
            "cache_status": cache_status,
            "symbol": args.symbol,
            "diff": args.diff,
            "changed_files": sorted(set(seed_files)),
            "impacted_files": impacted_files,
            "domains": sorted_domains,
            "mandatory_checks": sorted(mandatory_checks),
            "invariants": sorted(invariants),
            "commands": plan,
        }
        return _emit(payload, as_json=True)

    results = []
    for cmd in plan:
        proc = subprocess.run(cmd, cwd=str(REPO_ROOT), capture_output=True, text=True, check=False)
        results.append({
            "cmd": cmd,
            "returncode": proc.returncode,
            "stdout_tail": proc.stdout[-1000:],
            "stderr_tail": proc.stderr[-1000:],
        })
        if proc.returncode != 0:
            payload = {"ok": False, "mode": "exec", "results": results}
            if args.json:
                print(json.dumps(payload, sort_keys=True, indent=2))
            else:
                sys.stderr.write(proc.stderr or proc.stdout)
            return proc.returncode

    payload = {
        "ok": True,
        "mode": "exec",
        "domains": sorted_domains,
        "mandatory_checks": sorted(mandatory_checks),
        "invariants": sorted(invariants),
        "results": results,
    }
    return _emit(payload, as_json=args.json, text_lines=["GS_VERIFY=PASS"])


def cmd_build(args: argparse.Namespace, extra: list[str]) -> int:
    if not args.target:
        raise ControlPlaneError(2, "INVALID_TARGET", "missing --target")

    contract: dict[str, Any] | None = None
    if args.project:
        contract = _check_project_target_contract(args.project, args.target)
    elif args.target not in VALID_EMIT_TARGETS:
        raise ControlPlaneError(
            2,
            "INVALID_TARGET",
            f"expected --target in {list(VALID_EMIT_TARGETS)}, got {args.target!r}",
        )

    if args.dry_run:
        payload: dict[str, Any] = {
            "ok": True,
            "mode": "dry-run",
            "target": args.target,
            "project": args.project,
            "contract": contract,
            "command": [sys.executable, str(TARGET_EMIT_SCRIPT), "--target", args.target, *extra],
        }
        return _emit(payload, as_json=True)

    if not TARGET_EMIT_SCRIPT.is_file():
        raise ControlPlaneError(2, "MISSING_TARGET_EMIT", str(TARGET_EMIT_SCRIPT))
    cmd = [sys.executable, str(TARGET_EMIT_SCRIPT), "--target", args.target, *extra]
    proc = subprocess.run(cmd, cwd=str(REPO_ROOT), check=False)
    return proc.returncode


def cmd_evolve(args: argparse.Namespace) -> int:
    graph, cache_status = build_graph(
        REPO_ROOT, args.corpus, use_cache=not args.no_cache, cache_dir=args.cache_dir
    )
    if args.symbol:
        imp = _compute_impact(graph, args.symbol, max_depth=args.max_depth)
        payload: dict[str, Any] = {
            "ok": True,
            "mode": "evolve-plan",
            "cache_status": cache_status,
            "target": args.symbol,
            "graph_hash": graph["graph_hash"],
            "impacted_files": imp["impacted_files"],
            "mutation_domains": imp["mutation_domains"],
            "mandatory_checks": imp["mandatory_checks"],
            "invariants": imp["invariants"],
            "verify_commands": imp["recommended_commands"],
            "land_command": (
                f"scripts/gs-land-catalog.sh \"feat: evolve {args.symbol}\" "
                + " ".join(imp["definition_files"])
            ),
            "read_only": True,
        }
    else:
        domains = _load_mutation_domains()
        catalog = _load_catalog()
        payload = {
            "ok": True,
            "mode": "evolve-overview",
            "cache_status": cache_status,
            "graph_hash": graph["graph_hash"],
            "file_count": graph["file_count"],
            "symbol_count": graph["symbol_count"],
            "mutation_domain_count": len(domains),
            "mandatory_check_count": len(catalog.get("checks", [])),
            "land_helper": _rel_posix(LAND_CATALOG_SCRIPT, REPO_ROOT),
            "read_only": True,
        }
    return _emit(payload, as_json=True)


def cmd_handoff(args: argparse.Namespace) -> int:
    graph, cache_status = build_graph(
        REPO_ROOT, args.corpus, use_cache=not args.no_cache, cache_dir=args.cache_dir
    )
    domains = _load_mutation_domains()
    catalog = _load_catalog()
    payload: dict[str, Any] = {
        "ok": True,
        "schema": "gs-handoff/v1",
        "cache_status": cache_status,
        "head_sha": _git_head_sha(),
        "graph_hash": graph["graph_hash"],
        "file_count": graph["file_count"],
        "symbol_count": graph["symbol_count"],
        "mandatory_check_count": len(catalog.get("checks", [])),
        "mutation_domain_count": len(domains),
        "land_helper": _rel_posix(LAND_CATALOG_SCRIPT, REPO_ROOT),
    }
    if args.symbol:
        payload["impact"] = _compute_impact(graph, args.symbol, max_depth=args.max_depth)
    if args.store:
        payload["store"] = _read_store_overlay(args.store)
    text = [
        f"GS_HANDOFF=OK head={payload['head_sha'][:12]} graph={payload['graph_hash'][:12]} "
        f"cache={cache_status} checks={payload['mandatory_check_count']} domains={payload['mutation_domain_count']}"
    ]
    return _emit(payload, as_json=args.json, text_lines=text)


def _add_common_graph_args(p: argparse.ArgumentParser) -> None:
    p.add_argument("--corpus", action="append", help="Directory or .gs file to index (repeatable)")
    p.add_argument("--store", help="Optional .gs-store path for read-only SymbolStoreClient overlay")
    p.add_argument("--cache-dir", help="Override content-addressed graph cache directory")
    p.add_argument("--no-cache", action="store_true", help="Bypass graph cache")
    p.add_argument("--json", action="store_true", help="Emit deterministic JSON")


def build_parser() -> argparse.ArgumentParser:
    ap = argparse.ArgumentParser(prog="gs-impact-engine", description="GS Control-Plane CLI & Semantic Impact Engine")
    sub = ap.add_subparsers(dest="cmd")

    p_graph = sub.add_parser("graph", help="Summarize deterministic .gs dependency/symbol graph")
    _add_common_graph_args(p_graph)
    p_graph.add_argument("--file", help="Inspect symbols & dependencies of one repo-relative .gs file")

    p_query = sub.add_parser("query", help="Look up symbol definitions, callers, and callees")
    p_query.add_argument("symbol")
    _add_common_graph_args(p_query)

    p_impact = sub.add_parser("impact", help="Compute transitive blast radius & minimal checks")
    p_impact.add_argument("symbol")
    p_impact.add_argument("--max-depth", type=int, default=None)
    _add_common_graph_args(p_impact)

    p_verify = sub.add_parser("verify", help="Run or dry-run minimal catalog & mutation checks")
    p_verify.add_argument("--symbol", help="Derive minimal domains from semantic impact of symbol")
    p_verify.add_argument("--domain", action="append", help="Mutation domain(s) to verify")
    p_verify.add_argument("--changed-files", nargs="*", help="Changed files for transitive impact & verification")
    p_verify.add_argument("--diff", help="Git revision for `git diff --name-only <rev>`")
    p_verify.add_argument("--discovery", action="store_true", help="Run catalog discovery mode")
    p_verify.add_argument("--dry-run", action="store_true", help="Print verification plan only")
    p_verify.add_argument("--max-depth", type=int, default=None)
    _add_common_graph_args(p_verify)

    p_build = sub.add_parser("build", help="Validate project capability contract & route to gs-target-emit.py")
    p_build.add_argument("--target", required=True, help="Target triple or 'all'")
    p_build.add_argument("--project", help="Project ID from gs.projects.jsonl for pre-build capability contract")
    p_build.add_argument("--dry-run", action="store_true", help="Validate contract and print target command only")

    p_evolve = sub.add_parser("evolve", help="Emit read-only evolution & safe landing plan")
    p_evolve.add_argument("--symbol", help="Target symbol for evolution plan")
    p_evolve.add_argument("--max-depth", type=int, default=None)
    _add_common_graph_args(p_evolve)

    p_handoff = sub.add_parser("handoff", help="Emit deterministic handoff card")
    p_handoff.add_argument("--symbol", help="Optional symbol blast radius to attach")
    p_handoff.add_argument("--max-depth", type=int, default=None)
    _add_common_graph_args(p_handoff)

    return ap


def main(argv: list[str] | None = None) -> int:
    raw = list(sys.argv[1:] if argv is None else argv)
    cleaned = [tok for tok in raw if tok != "--semantic"]

    ap = build_parser()
    if cleaned and cleaned[0] == "build":
        args, extra = ap.parse_known_args(cleaned)
        try:
            return cmd_build(args, extra)
        except ControlPlaneError as exc:
            return _err_json(exc.code, exc.error, exc.detail)

    try:
        args = ap.parse_args(cleaned)
    except SystemExit as exc:
        return int(exc.code) if isinstance(exc.code, int) else 2

    if not args.cmd:
        return _err_json(2, "MISSING_VERB", "expected one of: graph, query, impact, verify, build, evolve, handoff")

    try:
        if args.cmd == "graph":
            return cmd_graph(args)
        if args.cmd == "query":
            return cmd_query(args)
        if args.cmd == "impact":
            return cmd_impact(args)
        if args.cmd == "verify":
            return cmd_verify(args)
        if args.cmd == "evolve":
            return cmd_evolve(args)
        if args.cmd == "handoff":
            return cmd_handoff(args)
        return _err_json(2, "UNKNOWN_VERB", str(args.cmd))
    except ControlPlaneError as exc:
        return _err_json(exc.code, exc.error, exc.detail)


def _run_selftest_symstore_repo_health() -> int:
    ns = {"__name__": "_run_selftest_symstore_repo_health", "__file__": str(Path(__file__).resolve())}
    code = '#!/usr/bin/env python3\n"""Repo-wide SymbolStoreClient health/audit, gs-impact-engine overlay check,\nand cold WAL replay vs snapshot_verified query benchmark on real .gs files.\n"""\n\nfrom __future__ import annotations\n\nimport hashlib\nimport importlib.util\nimport json\nimport os\nimport re\nimport subprocess\nimport sys\nimport tempfile\nimport time\nfrom pathlib import Path\n\nREPO_ROOT = Path(\n    os.environ.get(\n        "GS_REPO_ROOT",\n        str(Path(__file__).resolve().parent.parent),\n    )\n)\nCLI_PATH = REPO_ROOT / "scripts" / "gs-symbol-store.py"\nIMPACT_PATH = REPO_ROOT / "scripts" / "gs-impact-engine.py"\nENGINE_SRC = REPO_ROOT / "tools" / "gs-symbol-store" / "gs_symstore_engine.gs"\nSEED_ELF = Path(os.environ.get("GS_SEED", str(REPO_ROOT / "bootstrap" / "gs-seed.x86_64.elf")))\n\nCORPUS_DIRS = ("std", "src/selfhost", "tools/gs-symbol-store")\nFN_RE = re.compile(r"^\\s*(?:pub\\s+)?fn\\s+([A-Za-z_][A-Za-z0-9_]*)\\s*\\(", re.MULTILINE)\nMAX_SYMS = 500\nMASK_31 = 0x7FFFFFFF\n\n\ndef _load_symstore():\n    spec = importlib.util.spec_from_file_location("gs_symbol_store_repo_health", str(CLI_PATH))\n    if spec is None or spec.loader is None:\n        raise RuntimeError(f"failed to load {CLI_PATH}")\n    mod = importlib.util.module_from_spec(spec)\n    spec.loader.exec_module(mod)\n    return mod\n\n\ndef _ensure_engine_elf(tmp_dir: str) -> str:\n    env_elf = os.environ.get("GS_SYMSTORE_ENGINE_ELF")\n    if env_elf and os.path.isfile(env_elf):\n        return env_elf\n    for cand in (\n        REPO_ROOT / "tools" / "gs-symbol-store" / "gs_symstore_engine.elf",\n        REPO_ROOT / ".gs-cache" / "gs_symstore_engine.elf",\n    ):\n        if cand.is_file():\n            return str(cand)\n    out = os.path.join(tmp_dir, "gs_symstore_engine.elf")\n    res = subprocess.run(\n        [str(SEED_ELF), "--det-compile", str(ENGINE_SRC), out, "--cli", "--no-isolate"],\n        capture_output=True,\n        text=True,\n    )\n    if res.returncode != 0 or not os.path.isfile(out):\n        raise RuntimeError(f"failed to compile gs_symstore_engine.gs: {res.stderr.strip()}")\n    return out\n\n\ndef _u31_hash(text: str) -> int:\n    digest = hashlib.sha256(text.encode("utf-8")).digest()\n    return int.from_bytes(digest[:4], "little") & MASK_31\n\n\ndef _collect_corpus_symbols() -> tuple[int, list[tuple[int, int, int, int]]]:\n    files_scanned = 0\n    seen: set[int] = set()\n    rows: list[tuple[int, int, int, int]] = []\n    for rel_dir in CORPUS_DIRS:\n        base = REPO_ROOT / rel_dir\n        if not base.is_dir():\n            continue\n        for path in sorted(base.rglob("*.gs")):\n            try:\n                text = path.read_text(encoding="utf-8", errors="ignore")\n            except OSError:\n                continue\n            files_scanned += 1\n            rel = str(path.relative_to(REPO_ROOT))\n            for m in FN_RE.finditer(text):\n                name = m.group(1)\n                sym_id = _u31_hash(f"{rel}::{name}") or 1\n                if sym_id in seen:\n                    continue\n                seen.add(sym_id)\n                val_hash = _u31_hash(f"{name}:{len(text)}") or 1\n                # (sym_id, shard_id, val_hash, seq)\n                rows.append((sym_id, sym_id & 63, val_hash, 1))\n                if len(rows) >= MAX_SYMS:\n                    return files_scanned, rows\n    return files_scanned, rows\n\n\ndef main() -> int:\n    mod = _load_symstore()\n    files_scanned, rows = _collect_corpus_symbols()\n    if files_scanned == 0 or len(rows) < 50:\n        print(f"SYMSTORE_REPO_HEALTH=FAIL insufficient corpus files={files_scanned} syms={len(rows)}", file=sys.stderr)\n        return 1\n\n    with tempfile.TemporaryDirectory(prefix="gs_symstore_repo_health_") as tmp:\n        elf = _ensure_engine_elf(tmp)\n        store = os.path.join(tmp, "repo.gs-store")\n        os.environ["GS_SYMSTORE_ENGINE_ELF"] = elf\n\n        # 1. Populate real corpus symbols via NativeShardEngine\n        with mod.NativeShardEngine(store, elf_path=elf) as eng:\n            for sym_id, _shard_id, val_hash, arity in rows:\n                eng.patch(\n                    sym_id=sym_id,\n                    kind=1,\n                    name_hash=sym_id,\n                    arity=arity,\n                    eff_mask=0,\n                    body_hash=val_hash,\n                )\n            root_before = eng.query_root()["root"]\n\n        sample_syms = [rows[i][0] for i in range(0, len(rows), max(1, len(rows) // 25))][:25]\n\n        # 2. Cold benchmark: uncompacted WAL replay + query_sym per lookup\n        t0 = time.perf_counter()\n        cold_vals = {}\n        for sid in sample_syms:\n            with mod.NativeShardEngine(store, elf_path=elf) as eng:\n                eng.replay(rebuild_refs=False)\n                cold_vals[sid] = eng.query_sym(sid)["symbol"]["body_hash"]\n        cold_ms = (time.perf_counter() - t0) * 1000.0\n\n        # 3. Compact into GSNP v1 snapshot.bin\n        client = mod.SymbolStoreClient(store, engine="native", elf_path=elf)\n        comp = client.compact()\n        assert comp.get("snapshot_bytes", 0) > 0, f"expected snapshot_bytes > 0, got {comp}"\n        root_after = client.query_root()["root"]\n        assert root_after == root_before, f"root drift: {root_before} != {root_after}"\n\n        # 4. Warm snapshot_verified fast-path benchmark\n        t1 = time.perf_counter()\n        warm_vals = {sid: client.query_sym(sid)["symbol"]["body_hash"] for sid in sample_syms}\n        warm_ms = (time.perf_counter() - t1) * 1000.0\n        assert warm_vals == cold_vals, "cold vs snapshot_verified query parity mismatch"\n        speedup = cold_ms / max(warm_ms, 0.001)\n\n        # 5. Read-only health & CLI audit --strict\n        h = client.health()\n        assert h.get("status") == "ok" and h.get("healthy") is True, f"unexpected health status: {h}"\n        res_audit = subprocess.run(\n            [sys.executable, str(CLI_PATH), "audit", "--store", store, "--strict"],\n            capture_output=True,\n            text=True,\n        )\n        assert res_audit.returncode == 0, f"audit --strict failed: {res_audit.stdout} {res_audit.stderr}"\n\n        # 6. Verify gs-impact-engine.py --store overlay reads SymbolStoreClient cleanly\n        res_imp = subprocess.run(\n            [sys.executable, str(IMPACT_PATH), "graph", "--corpus", "tools/gs-symbol-store", "--store", store, "--json"],\n            capture_output=True,\n            text=True,\n        )\n        assert res_imp.returncode == 0, f"gs-impact-engine failed: {res_imp.stderr}"\n        imp_json = json.loads(res_imp.stdout)\n        overlay = imp_json.get("store_overlay") or imp_json.get("store") or {}\n        assert overlay, f"missing store overlay in gs-impact-engine output keys={list(imp_json.keys())}"\n\n        # 7. Fail-closed tamper test: flip 1 byte in snapshot.bin\n        snap_path = Path(store) / "refs" / "snapshot.bin"\n        raw = bytearray(snap_path.read_bytes())\n        raw[-1] ^= 0xFF\n        snap_path.write_bytes(bytes(raw))\n        res_tamper = subprocess.run(\n            [sys.executable, str(CLI_PATH), "audit", "--store", store, "--strict"],\n            capture_output=True,\n            text=True,\n        )\n        assert res_tamper.returncode != 0, "expected audit --strict to fail on corrupted snapshot.bin"\n\n        print(\n            f"SYMSTORE_REPO_HEALTH=PASS files={files_scanned} syms={len(rows)} "\n            f"queries={len(sample_syms)} cold_ms={cold_ms:.2f} warm_ms={warm_ms:.2f} "\n            f"speedup={speedup:.2f}x root={root_after} snap_bytes={comp[\'snapshot_bytes\']} "\n            f"tamper_rc={res_tamper.returncode}"\n        )\n    return 0\n\n\nif __name__ == "__main__":\n    raise SystemExit(main())\n'
    exec(compile(code, "test-symstore-repo-health.py", "exec"), ns)
    return int(ns["main"]() or 0)


if __name__ == "__main__":
    import sys as _sys
    if "--selftest-symstore-repo-health" in _sys.argv[1:]:
        raise SystemExit(_run_selftest_symstore_repo_health())
    sys.exit(main())
