#!/usr/bin/env python3
"""Repo-wide SymbolStoreClient health/audit, gs-impact-engine overlay check,
and cold WAL replay vs snapshot_verified query benchmark on real .gs files.
"""

from __future__ import annotations

import hashlib
import importlib.util
import json
import os
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path

REPO_ROOT = Path(
    os.environ.get(
        "GS_REPO_ROOT",
        str(Path(__file__).resolve().parent.parent),
    )
)
CLI_PATH = REPO_ROOT / "scripts" / "gs-symbol-store.py"
IMPACT_PATH = REPO_ROOT / "scripts" / "gs-impact-engine.py"
ENGINE_SRC = REPO_ROOT / "tools" / "gs-symbol-store" / "gs_symstore_engine.gs"
SEED_ELF = Path(os.environ.get("GS_SEED", str(REPO_ROOT / "bootstrap" / "gs-seed.x86_64.elf")))

CORPUS_DIRS = ("std", "src/selfhost", "tools/gs-symbol-store")
FN_RE = re.compile(r"^\s*(?:pub\s+)?fn\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(", re.MULTILINE)
MAX_SYMS = 500
MASK_31 = 0x7FFFFFFF


def _load_symstore():
    spec = importlib.util.spec_from_file_location("gs_symbol_store_repo_health", str(CLI_PATH))
    if spec is None or spec.loader is None:
        raise RuntimeError(f"failed to load {CLI_PATH}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _ensure_engine_elf(tmp_dir: str) -> str:
    env_elf = os.environ.get("GS_SYMSTORE_ENGINE_ELF")
    if env_elf and os.path.isfile(env_elf):
        return env_elf
    for cand in (
        REPO_ROOT / "tools" / "gs-symbol-store" / "gs_symstore_engine.elf",
        REPO_ROOT / ".gs-cache" / "gs_symstore_engine.elf",
    ):
        if cand.is_file():
            return str(cand)
    out = os.path.join(tmp_dir, "gs_symstore_engine.elf")
    res = subprocess.run(
        [str(SEED_ELF), "--det-compile", str(ENGINE_SRC), out, "--cli", "--no-isolate"],
        capture_output=True,
        text=True,
    )
    if res.returncode != 0 or not os.path.isfile(out):
        raise RuntimeError(f"failed to compile gs_symstore_engine.gs: {res.stderr.strip()}")
    return out


def _u31_hash(text: str) -> int:
    digest = hashlib.sha256(text.encode("utf-8")).digest()
    return int.from_bytes(digest[:4], "little") & MASK_31


def _collect_corpus_symbols() -> tuple[int, list[tuple[int, int, int, int]]]:
    files_scanned = 0
    seen: set[int] = set()
    rows: list[tuple[int, int, int, int]] = []
    for rel_dir in CORPUS_DIRS:
        base = REPO_ROOT / rel_dir
        if not base.is_dir():
            continue
        for path in sorted(base.rglob("*.gs")):
            try:
                text = path.read_text(encoding="utf-8", errors="ignore")
            except OSError:
                continue
            files_scanned += 1
            rel = str(path.relative_to(REPO_ROOT))
            for m in FN_RE.finditer(text):
                name = m.group(1)
                sym_id = _u31_hash(f"{rel}::{name}") or 1
                if sym_id in seen:
                    continue
                seen.add(sym_id)
                val_hash = _u31_hash(f"{name}:{len(text)}") or 1
                # (sym_id, shard_id, val_hash, seq)
                rows.append((sym_id, sym_id & 63, val_hash, 1))
                if len(rows) >= MAX_SYMS:
                    return files_scanned, rows
    return files_scanned, rows


def main() -> int:
    mod = _load_symstore()
    files_scanned, rows = _collect_corpus_symbols()
    if files_scanned == 0 or len(rows) < 50:
        print(f"SYMSTORE_REPO_HEALTH=FAIL insufficient corpus files={files_scanned} syms={len(rows)}", file=sys.stderr)
        return 1

    with tempfile.TemporaryDirectory(prefix="gs_symstore_repo_health_") as tmp:
        elf = _ensure_engine_elf(tmp)
        store = os.path.join(tmp, "repo.gs-store")
        os.environ["GS_SYMSTORE_ENGINE_ELF"] = elf

        # 1. Populate real corpus symbols via NativeShardEngine
        with mod.NativeShardEngine(store, elf_path=elf) as eng:
            for sym_id, _shard_id, val_hash, arity in rows:
                eng.patch(
                    sym_id=sym_id,
                    kind=1,
                    name_hash=sym_id,
                    arity=arity,
                    eff_mask=0,
                    body_hash=val_hash,
                )
            root_before = eng.query_root()["root"]

        sample_syms = [rows[i][0] for i in range(0, len(rows), max(1, len(rows) // 25))][:25]

        # 2. Cold benchmark: uncompacted WAL replay + query_sym per lookup
        t0 = time.perf_counter()
        cold_vals = {}
        for sid in sample_syms:
            with mod.NativeShardEngine(store, elf_path=elf) as eng:
                eng.replay(rebuild_refs=False)
                cold_vals[sid] = eng.query_sym(sid)["symbol"]["body_hash"]
        cold_ms = (time.perf_counter() - t0) * 1000.0

        # 3. Compact into GSNP v1 snapshot.bin
        client = mod.SymbolStoreClient(store, engine="native", elf_path=elf)
        comp = client.compact()
        assert comp.get("snapshot_bytes", 0) > 0, f"expected snapshot_bytes > 0, got {comp}"
        root_after = client.query_root()["root"]
        assert root_after == root_before, f"root drift: {root_before} != {root_after}"

        # 4. Warm snapshot_verified fast-path benchmark
        t1 = time.perf_counter()
        warm_vals = {sid: client.query_sym(sid)["symbol"]["body_hash"] for sid in sample_syms}
        warm_ms = (time.perf_counter() - t1) * 1000.0
        assert warm_vals == cold_vals, "cold vs snapshot_verified query parity mismatch"
        speedup = cold_ms / max(warm_ms, 0.001)

        # 5. Read-only health & CLI audit --strict
        h = client.health()
        assert h.get("status") == "ok" and h.get("healthy") is True, f"unexpected health status: {h}"
        res_audit = subprocess.run(
            [sys.executable, str(CLI_PATH), "audit", "--store", store, "--strict"],
            capture_output=True,
            text=True,
        )
        assert res_audit.returncode == 0, f"audit --strict failed: {res_audit.stdout} {res_audit.stderr}"

        # 6. Verify gs-impact-engine.py --store overlay reads SymbolStoreClient cleanly
        res_imp = subprocess.run(
            [sys.executable, str(IMPACT_PATH), "graph", "--corpus", "tools/gs-symbol-store", "--store", store, "--json"],
            capture_output=True,
            text=True,
        )
        assert res_imp.returncode == 0, f"gs-impact-engine failed: {res_imp.stderr}"
        imp_json = json.loads(res_imp.stdout)
        overlay = imp_json.get("store_overlay") or imp_json.get("store") or {}
        assert overlay, f"missing store overlay in gs-impact-engine output keys={list(imp_json.keys())}"

        # 7. Fail-closed tamper test: flip 1 byte in snapshot.bin
        snap_path = Path(store) / "refs" / "snapshot.bin"
        raw = bytearray(snap_path.read_bytes())
        raw[-1] ^= 0xFF
        snap_path.write_bytes(bytes(raw))
        res_tamper = subprocess.run(
            [sys.executable, str(CLI_PATH), "audit", "--store", store, "--strict"],
            capture_output=True,
            text=True,
        )
        assert res_tamper.returncode != 0, "expected audit --strict to fail on corrupted snapshot.bin"

        print(
            f"SYMSTORE_REPO_HEALTH=PASS files={files_scanned} syms={len(rows)} "
            f"queries={len(sample_syms)} cold_ms={cold_ms:.2f} warm_ms={warm_ms:.2f} "
            f"speedup={speedup:.2f}x root={root_after} snap_bytes={comp['snapshot_bytes']} "
            f"tamper_rc={res_tamper.returncode}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
