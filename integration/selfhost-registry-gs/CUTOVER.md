# Cutover Plan: Retiring `src/selfhost/modules.mjs`, `src/selfhost/describe.mjs`, and `src/selfhost/bootstrap-targets.mjs`

Pure-GS zero-libc replacements:
- `integration/selfhost-registry-gs/gs_selfhost_registry.elf` (source: `gs_selfhost_registry.gs`) — replaces `src/selfhost/modules.mjs` and `src/selfhost/describe.mjs`
- `integration/selfhost-registry-gs/gs_bootstrap_targets.elf` (source: `gs_bootstrap_targets.gs`) — replaces `src/selfhost/bootstrap-targets.mjs` using `integration/selfhost-registry-gs/bootstrap-targets.tsv` (115 rows)

Active frozen files NOT touched by this work:
- `src/mcp-stdio.mjs`
- `src/selfhost/sha256.gs`
- `selfhost-pure-gs/runtime/gs_driver_p3.elf`

## Root Cause of Missing `scripts/legacy-archive/generated/native-storage-tree.mjs` (and `native-storage.mjs`)

- Commit `207665c0be693ab8b25752045f967f9231d3915a` (`scripts: retire scripts/legacy-archive (72 dead .mjs + 2 obsolete .md deleted)`, Fri Dec 25 23:35:19 2026 +0300) deleted `scripts/legacy-archive/` assuming zero live callers.
- Both `scripts/legacy-archive/generated/native-storage-tree.mjs` and `scripts/legacy-archive/generated/native-storage.mjs` existed in `207665c0b^`.
- **156 stale references** to `scripts/legacy-archive` remain inside `src/` (including `src/cli.mjs:3`, `src/selfhost/bootstrap-targets.mjs:11`, `src/evolution.mjs`, `src/native-motion.mjs`, etc.).
- Live Node.js v22.23.5 failures reproduced:
  - `import("./src/selfhost/describe.mjs")` -> `ERR_MODULE_NOT_FOUND Cannot find module '/srv/projects/gs-code/scripts/legacy-archive/generated/native-storage-tree.mjs' imported from /srv/projects/gs-code/src/cli.mjs`
  - `import("./src/selfhost/bootstrap-targets.mjs")` -> `ERR_MODULE_NOT_FOUND Cannot find module '/srv/projects/gs-code/scripts/legacy-archive/generated/native-storage.mjs' imported from /srv/projects/gs-code/src/selfhost/bootstrap-targets.mjs`
- Resolution strategy: do **not** revive `scripts/legacy-archive/` and do **not** touch frozen `src/mcp-stdio.mjs`. Both `gs_selfhost_registry.elf` and `gs_bootstrap_targets.elf` bypass Node.js and `scripts/legacy-archive/` completely via direct Linux syscalls (`openat`, `read`, `write`, `close`, `mmap`, `exit_group`).

## Current Call Sites Blocking Retirement

1. **`src/mcp-stdio.mjs` (FROZEN)**
   - Line 8: `import { describeSelfhost, selfhostSelectionFields } from "./selfhost/describe.mjs";`
   - Line 38: `import { selfhostModules, readSelfhostSource } from "./selfhost/modules.mjs";`
   - Lines 3112, 3131, 3152, 3173: dynamic `await import("./selfhost/modules.mjs")`
   - Line 12565: lists `"selfhost/modules.mjs"` in `sourceFiles`
2. **`src/cli.mjs`**
   - Line 11171: `await import("./selfhost/describe.mjs")`
   - Lines 11586, 11619, 11634, 11976, 12001, 12061, 21258: `await import("./selfhost/modules.mjs")`
3. **`src/native-machine-linux.mjs`**
   - Line 14: `import { nativeSourceCompilerModule, readSelfhostSource, nativeHttpServerModule } from "./selfhost/modules.mjs";`
4. **`src/native-machine-linux-frontend.mjs`**
   - Line 9: `import { selfhostModules, readSelfhostSource, nativeSourceCompilerModule, nativeSourceCommandModule } from "./selfhost/modules.mjs";`
5. **`integration/native-json/runtime.mjs`**
   - Line 4: `import { readRegisteredNativeSource } from "../../src/selfhost/modules.mjs";`

## Pure-GS CLI Interfaces

### `gs_selfhost_registry.elf` (replaces `modules.mjs` & `describe.mjs`)

```sh
gs_selfhost_registry.elf [--manifest <path>] count
gs_selfhost_registry.elf [--manifest <path>] list
gs_selfhost_registry.elf [--manifest <path>] lookup <module_id>
gs_selfhost_registry.elf [--manifest <path>] deps <module_id>
gs_selfhost_registry.elf [--manifest <path>] describe <module_id> [summary|signatures]
```

Exit codes: `0` success, `1` unknown module, `2` usage error or cyclic dependency, `3` unknown dependency, `4` failed to open manifest or source file.

### `gs_bootstrap_targets.elf` (replaces `bootstrap-targets.mjs`)

Reads `integration/selfhost-registry-gs/bootstrap-targets.tsv` (115 rows: `record-buffer`: 27, `linux-image`: 23, `linux-receipt`: 23, `javascript`: 37, `word-table`: 1, `frontend-image`: 2, `frontend-receipt`: 2).

```sh
gs_bootstrap_targets.elf [--targets <path>] count
gs_bootstrap_targets.elf [--targets <path>] list
gs_bootstrap_targets.elf [--targets <path>] lookup <source_or_output>
gs_bootstrap_targets.elf [--targets <path>] filter-target <target_kind>
gs_bootstrap_targets.elf [--targets <path>] record-width <u8|u16|s32|u32|safe64>
gs_bootstrap_targets.elf [--targets <path>] validate-storage-width <4|8>
gs_bootstrap_targets.elf [--targets <path>] stats
```

Exit codes: `0` success, `1` target not found, `2` usage error, invalid width/kind, or retired `python` target, `4` failed to open targets TSV file.

## Exact Cutover Steps (When `src/mcp-stdio.mjs` Unfreezes)

1. Verify `gs_selfhost_registry.elf` and `gs_bootstrap_targets.elf` pass 2x deterministic `env -i` rebuilds, `python3 integration/selfhost-registry-gs/verify_parity.py`, and `python3 integration/selfhost-registry-gs/verify_bootstrap_targets_parity.py`.
2. Switch `src/mcp-stdio.mjs` selfhost module lookup / `describe` tool handlers to exec `integration/selfhost-registry-gs/gs_selfhost_registry.elf` (or the equivalent `gs-mcp-stdio.elf` internal call once MCP stdio cuts over to `integration/native-mcp-zero-libc/`).
3. Switch remaining call sites in `src/cli.mjs`, `src/native-machine-linux.mjs`, `src/native-machine-linux-frontend.mjs`, and `integration/native-json/runtime.mjs` to read `std/manifest.tsv` / `integration/selfhost-registry-gs/bootstrap-targets.tsv` or invoke the pure-GS CLIs.
4. Confirm zero remaining `modules.mjs` / `describe.mjs` / `bootstrap-targets.mjs` imports via `grep -rn "modules\.mjs\|describe\.mjs\|bootstrap-targets\.mjs" src/ scripts/ integration/`.
5. Remove `src/selfhost/modules.mjs` (12,390 B), `src/selfhost/describe.mjs` (9,803 B), and `src/selfhost/bootstrap-targets.mjs` (22,756 B) in a single commit directly on `main` / `origin/main` (via `flock -x .git/gs-land.lock` + isolated `GIT_INDEX_FILE`).
