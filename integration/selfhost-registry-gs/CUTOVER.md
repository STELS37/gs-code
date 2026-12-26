# Cutover Plan: Retiring `src/selfhost/modules.mjs` and `src/selfhost/describe.mjs`

Pure-GS zero-libc replacement: `integration/selfhost-registry-gs/gs_selfhost_registry.elf`
Source: `integration/selfhost-registry-gs/gs_selfhost_registry.gs`
Active frozen files NOT touched by this commit:
- `src/mcp-stdio.mjs`
- `src/selfhost/sha256.gs`
- `selfhost-pure-gs/runtime/gs_driver_p3.elf`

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

## Existing Upstream Breakage Found During Parity Verification

- `src/selfhost/describe.mjs` currently fails to import under Node.js v22.23.5 because `src/cli.mjs` imports missing `scripts/legacy-archive/generated/native-storage-tree.mjs` (`ERR_MODULE_NOT_FOUND`).
- `gs_selfhost_registry.elf describe <id> [summary|signatures]` avoids Node.js and `native-storage-tree.mjs` completely by reading `std/manifest.tsv` and the target `.gs` file directly via Linux syscalls (`openat`, `read`, `write`, `close`, `mmap`, `exit_group`).

## Pure-GS CLI Interface

```sh
gs_selfhost_registry.elf [--manifest <path>] count
gs_selfhost_registry.elf [--manifest <path>] list
gs_selfhost_registry.elf [--manifest <path>] lookup <module_id>
gs_selfhost_registry.elf [--manifest <path>] deps <module_id>
gs_selfhost_registry.elf [--manifest <path>] describe <module_id> [summary|signatures]
```

Exit codes: `0` success, `1` unknown module, `2` usage error or cyclic dependency, `3` unknown dependency, `4` failed to open manifest or source file.

## Exact Cutover Steps (When `src/mcp-stdio.mjs` Unfreezes)

1. Verify `gs_selfhost_registry.elf` passes 2x deterministic `env -i` rebuild and `python3 integration/selfhost-registry-gs/verify_parity.py`.
2. Switch `src/mcp-stdio.mjs` selfhost module lookup / `describe` tool handlers to exec `integration/selfhost-registry-gs/gs_selfhost_registry.elf` (or the equivalent `gs-mcp-stdio.elf` internal call once MCP stdio cuts over to `integration/native-mcp-zero-libc/`).
3. Switch remaining call sites in `src/cli.mjs`, `src/native-machine-linux.mjs`, `src/native-machine-linux-frontend.mjs`, and `integration/native-json/runtime.mjs` to read `std/manifest.tsv` or invoke `gs_selfhost_registry.elf`.
4. Confirm zero remaining `modules.mjs` / `describe.mjs` imports via `grep -rn "modules\.mjs\|describe\.mjs" src/ scripts/ integration/`.
5. Remove `src/selfhost/modules.mjs` (12,390 B) and `src/selfhost/describe.mjs` (9,803 B) in a single commit directly on `main` / `origin/main` (via `flock -x .git/gs-land.lock` + isolated `GIT_INDEX_FILE`).
