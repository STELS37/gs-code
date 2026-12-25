# Symbol-Level Semantic Store Specification (Phase 1)

**Task:** `GSR-SYMBOL-LEVEL-SEMANTIC-STORE`
**Status:** Phase 1 Spec & Standalone Zero-LibC Query Prototype (`gs_symbol_query_core.elf`)
**Goal:** Eliminate reading and editing 250+ KB monolithic `main.gs` files by providing deterministic symbol-level query (`gs-query`) and atomic optimistic-locked patching (`gs-patch`).

## 1. `gs-query <file.gs> <symbol>` Contract

### CLI (Phase 1 Prototype)

```text
gs_symbol_query_core.elf list  <file.gs>
gs_symbol_query_core.elf stats <file.gs> <symbol>
gs_symbol_query_core.elf query <file.gs> <symbol>
```

### Exit Codes (Fail-Closed)

| Code | Meaning |
|---|---|
| `0` | Success |
| `2` | Invalid CLI arguments / unknown command |
| `3` | Missing file or non-regular file |
| `4` | Symlink rejected (`lstat` + `O_NOFOLLOW`) |
| `5` | Symbol not found |
| `6` | File read / size cap error (`> 1 MiB`) |

### Output Contract

- `query` emits a deterministic header (`symbol`, `line`, `query_bytes`, `file_bytes`, `saved_pct`, `sha256`), followed by direct dependency signature lines (`# dep: fn <name>(...)`) only, followed by the exact target function span `[start, end)`.
- Future JSON envelope (`--format json`, Phase 2):

```json
{
  "symbol": "gc26_unified_core_step",
  "file": "apps/pure-gs/greenchat/main.gs",
  "line": 5076,
  "file_bytes": 258489,
  "query_bytes": 3471,
  "saved_bytes": 255018,
  "saved_pct": 98,
  "symbol_sha256": "76e3460bc066faa757d9b7f6446728cb9c185cd66162f6a834fab17ef31ea625",
  "deps": ["fn ..."],
  "body": "fn gc26_unified_core_step(...) ..."
}
```

### Measured Byte Savings (Live `origin/main` via `gs_symbol_query_core.elf`)

| File | File Bytes | Symbol | Query Bytes | Saved Bytes | Saved % | Direct Deps |
|---|---|---|---|---|---|---|
| `apps/pure-gs/myvpn/main.gs` | `32,772` | `mvpn_v326_hi33` | `362` | `32,410` | **`98%`** | `4` |
| `apps/pure-gs/myvpn/main.gs` | `32,772` | `mvpn_unified_migration_v326_decide` | `6,465` | `26,307` | **`80%`** | `29` |
| `apps/pure-gs/greenchat/main.gs` | `258,489` | `gc26_metric_ok` | `311` | `258,178` | **`99%`** | `0` |
| `apps/pure-gs/greenchat/main.gs` | `258,489` | `gc26_unified_core_step` | `3,471` | `255,018` | **`98%`** | `14` |

## 2. `gs-patch <file.gs> <symbol>` Contract (Phase 2)

### CLI

```text
gs-patch <file.gs> <symbol> --expect-sha256 <hex64> --replacement <patch.gs>
```

### JSON Response Contract

```json
{
  "status": "ok",
  "file": "apps/pure-gs/greenchat/main.gs",
  "symbol": "gc26_metric_ok",
  "old_sha256": "<hex64>",
  "new_sha256": "<hex64>",
  "old_file_sha256": "<hex64>",
  "new_file_sha256": "<hex64>",
  "signature_changed": false,
  "affected_callers": [],
  "atomic_rename": true
}
```

### Safety & Atomicity Guarantees

1. **Optimistic Locking:** Rejects with exit code `9` (`ERR_STALE_SYMBOL`) if current `symbol_sha256` != `--expect-sha256`.
2. **Symlink Hardening:** Opens target file and temp sibling with `O_NOFOLLOW`.
3. **Caller Impact Check:** Scans all top-level `fn` spans for direct calls to `<symbol>`. If the function signature changes, returns `affected_callers` and requires `--allow-sig-change` or refuses (`rc=10`).
4. **Atomic Commit:** Writes `<file>.tmp.<pid>`, calls `fsync`, atomically `rename`s onto `<file>`, and recomputes incremental symbol + file SHA-256 index.
5. **No Full-File Rewrite in Agent Context:** Agents pass only the replacement function body (typically `0.3–6 KB`) instead of regenerating a `258 KB` monolith.
