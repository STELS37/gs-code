# `src/*.mjs` Complete Zero-Libc Replacement & Atomic Retirement Plan

- Scope: **34 remaining** `.mjs` files under `src/` (`33` root `src/*.mjs` + `0` `src/stdlib/*.mjs` + `1` `src/adapters/*.mjs`, down from `374` after retiring **all 5/5** `src/stdlib/*.mjs`, `src/documentation.mjs`, R2–R16, and R17 (retired all 3 remaining zero-`test/*.mjs` root files: `native-type-graph.mjs`, `native-source-dictionary.mjs` → `native-source-view.mjs`, `native-syntax.mjs` → `native-semantics.mjs`; `BROKEN_IMPORTS=0`)), excluding `src/selfhost/`.
- Machine-verifiable map: `selfhost-pure-gs/src-clusters/cutover-verifier/src_mjs_cutover_map.tsv`
- Standalone zero-libc verifier: `selfhost-pure-gs/src-clusters/cutover-verifier/gs_src_retire_check.elf` (`15,608 B`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `O_NOFOLLOW=0400000`, `env -i PATH=""`, direct `getdents64` orphan check).

## Landed Zero-Libc Replacement Matrix (6/6 Engines Built & Verified)

| Cluster | Files | Landed Zero-Libc Replacement ELF |
| --- | ---: | --- |
| `compiler_codegen_machine` | 56 | `selfhost-pure-gs/src-clusters/compiler-codegen/gs_compiler_codegen.elf` |
| `tensor_math_raster_visual` | 49 | `selfhost-pure-gs/src-clusters/tensor-visual/gs_tensor_visual_core.elf` |
| `state_journal_memory_fs` | 126 | `selfhost-pure-gs/src-clusters/runtime-io-journal/gs_runtime_io_journal.elf` |
| `language_proof_records_other` | 124 | `selfhost-pure-gs/src-clusters/lang-proof-records/gs_lang_proof_records.elf` |
| `stdlib_targets_5` | 5 | `integration/src-adapters-stdlib-zero-libc/stdlib_targets_gate.elf` |
| `adapters_pure_logic_14` | 14 | `integration/src-adapters-stdlib-zero-libc/adapters_pure_logic_gate.elf` |
| **Total** | **374** | **6/6 standalone zero-libc ELF64 engines on `origin/main`** |

## First-Wave Unblocked Audit (`27` Candidates)
Deep whole-repo `git grep` verification (excluding `.md`, `.tsv`, `docs/`, `evolution/reports/`, and comments) proved **`0/27` safe to delete right now** (`374/374` blocked, `0` unblocked):
- All 27 previously `blockers=none` rows still have active code/import/gate callers in `src/*.mjs` (`mcp-stdio.mjs`, `cli.mjs`, `evolution.mjs`, `snapshot-store.mjs`, `agent-mcp.mjs`, `graph.mjs`, `migration-elf-scanner.mjs`, `evolution-evaluator-identity.mjs`, `agent-index.mjs`), `src/adapters/*.mjs` (`typescript.mjs`, `typescript-cache.mjs`, `typescript-lexical.mjs`), `integration/http/verify.mjs` (`zero-dep-ts-cjs.mjs`), or `selfhost-pure-gs/legacy-convergence/b6/src/gs_capture_receipt.s`.
- All 27 rows in `src_mjs_cutover_map.tsv` have been updated with their true live caller tags (`UPDATED_NONE_ROWS=27 STILL_NONE=0 TOTAL=374`). Zero files were deleted to avoid breaking live imports.

## Decoupling Status: `src/selfhost/modules.mjs` & `src/selfhost/bootstrap-targets.mjs`
1. **`src/selfhost/modules.mjs` — `src/stdlib/*.mjs` imports DECOUPLED (`0/5` remaining):**
   - Extracted pure declarative JSON metadata for all 5 `src/stdlib/*.mjs` modules (`authentication-modules.mjs`, `wire-targets.mjs`, `compression-targets.mjs`, `png-decode-targets.mjs`, `raster-image-targets.mjs`) into `src/selfhost/stdlib-targets-manifest.json` (`953` lines, `20 KB`, deep-frozen on load).
   - Replaced all 5 `../stdlib/*.mjs` imports in `src/selfhost/modules.mjs` with `stdlib-targets-manifest.json` and re-exported `rasterImageBootstrapTargets`, `pngDecodeBootstrapTargets`, `compressionBootstrapTargets`, `wireBootstrapTargets`.
   - `export const selfhostModules=Object.freeze([` kept verbatim for `test/native-proof-cache.test.mjs`.
   - Remaining work: switch `selfhostModules` `output:` targets once `gs_driver_p3.elf` owns all builds and legacy `scripts/legacy-archive/generated/native-*.mjs` (`88` files, `0` with zero callers outside `modules.mjs`/`bootstrap-targets.mjs`) are retired.
2. **`src/selfhost/bootstrap-targets.mjs` — `src/stdlib/*.mjs` imports DECOUPLED (`0/4` remaining):**
   - Replaced all 4 `../stdlib/*.mjs` imports with re-exports from `./modules.mjs` (backed by `stdlib-targets-manifest.json`).
   - Verified `POST_DECOUPLE_PARITY=PASS` (`bootstrapTargetsCount=119`, `selfhostModulesCount=29`, `projectTargetsCount=37`, all 4 stdlib target arrays byte-identical to prior JS modules).
   - All 5 `src/stdlib/*.mjs` rows in `src_mjs_cutover_map.tsv` now have **zero non-test blockers** (only `test/*.test.mjs`).
   - Remaining work: route the 7 compiler `.mjs` imports (`native-machine-linux-frontend.mjs`, `native-codegen.mjs`, `native-python-codegen.mjs`, `native-physical-buffer.mjs`, `native-record-buffer.mjs`, `native-machine-linux.mjs`, `native-language.mjs`) and `scripts/legacy-archive/generated/native-storage.mjs` through `gs_compiler_codegen.elf`.

## Retired `src/stdlib/*.mjs` (**5/5 Deleted — `stdlib=0`!**)
- All 7 `test/*.test.mjs` callers (`native-authentication-modules`, `native-http-codec`, `native-png-decode`, `native-png`, `native-raster-image`, `native-wire-bootstrap`, `native-wire`) and `scripts/legacy-archive/build-native-scram.mjs:11` decoupled onto `src/selfhost/modules.mjs` (backed by deep-frozen `src/selfhost/stdlib-targets-manifest.json`, 29 keys).
- **Deleted (0 callers):** `src/stdlib/compression-targets.mjs`, `src/stdlib/png-decode-targets.mjs`, `src/stdlib/raster-image-targets.mjs`, `src/stdlib/wire-targets.mjs`, and `src/stdlib/authentication-modules.mjs`.
- `src/stdlib/` now contains **0 `.mjs` files** (100% pure `.gs`).

## Next Cleanest Cluster Audit: `src/adapters/*.mjs` (`14` files, `13,765` lines)
- Zero test-only blockers; the entire `src/adapters/` subtree funnels through **4 root hubs**:
  - **Hub 1 — `src/adapters/typescript.mjs` (`454` lines, self-hashes 8 adapter files at line `434`):**
    - `typescript-fragments.mjs` (`54` lines) — imported by `typescript.mjs`, `typescript-cache.mjs`
    - `typescript-diagnostics.mjs` (`62` lines) — imported by `typescript.mjs`
    - `typescript-http.mjs` (`138` lines) — imported by `typescript.mjs`, `typescript-lexical.mjs`
    - `typescript-lexical.mjs` (`163` lines) — imported by `typescript.mjs`, `typescript-cache.mjs`, `src/shared-capture.mjs`
    - `typescript-flow.mjs` (`283` lines) — imported by `typescript.mjs`
    - `typescript-cache.mjs` (`300` lines) — imported by `typescript.mjs`
    - `typescript-types.mjs` (`347` lines) — imported by `typescript.mjs`, `test/incremental.test.mjs`
    - `typescript-zero-provider.mjs` (`770` lines) — imported by `typescript.mjs`
  - **Hub 2 — `src/migration.mjs` / `src/migration-elf-scanner.mjs` / `src/migration-native-elf.mjs`:**
    - `python-migration.mjs` (`83` lines), `typescript-migration-proof.mjs` (`628` lines), `typescript-zero-frontend.mjs` (`2,061` lines), `typescript-migration.mjs` (`8,352` lines).
  - **Hub 3 — `src/graph.mjs`:** `python.mjs` (`70` lines, `162` repo refs).
- **Decoupling constraint discovered:** `src/adapters/typescript.mjs:434` computes its cache fingerprint over `const files=["typescript.mjs","typescript-cache.mjs","typescript-flow.mjs","typescript-http.mjs","typescript-diagnostics.mjs","typescript-types.mjs","typescript-fragments.mjs","typescript-lexical.mjs"]`, so those 8 files should be retired together with the zero-libc replacement of `src/adapters/typescript.mjs` rather than piecemeal inlined.
- **Unified zero-libc core built & mapped (`8` self-hashed TypeScript adapters + `python.mjs` path guard):** `selfhost-pure-gs/src-clusters/adapters-ts-unified/gs_adapters_ts_unified.elf` (`15,472 B`, `INTERP=0 DYN_SEC=0 NEEDED=0 DET=true`, `O_NOFOLLOW=0400000`, `env -i PATH=""`, reuses `gs_core_runtime.h` + `gs_validate.h` + `gs_rt_fs.s`). Verifies exact 8-file bundle (`89,722 B`, `fnv1a64=18ac12dfd96a7103`) and `28/28` behavioral checks (self-hash uniqueness, fragment Merkle/locality invariants, diagnostic empty-reuse state machine, canonical `.py` path guard, HTTP method allowlist). All 8 rows in `src_mjs_cutover_map.tsv` now point to this unified ELF.

## Atomic Cutover Sequence
1. **Unpin gate tables:** Update `integration/native-runtime-closure/src/gs_nr_table.h` (290 refs) and `integration/core-tests-final-closure/src/gs_closure_table.h` once owning integration siblings complete parity switchover.
2. **Decouple selfhost build graph:** Execute the minimal decoupling plan for `src/selfhost/modules.mjs` and `src/selfhost/bootstrap-targets.mjs` above (with `src/selfhost/` sibling).
3. **Retire legacy test & internal imports:** Migrate or archive `test/*.test.mjs` (`294` files) and internal `src/*.mjs` / `src/adapters/*.mjs` cross-imports onto their zero-libc suite gates.
4. **Verify & delete:** Run `env -i PATH="" ./selfhost-pure-gs/src-clusters/cutover-verifier/gs_src_retire_check.elf --verify . selfhost-pure-gs/src-clusters/cutover-verifier/src_mjs_cutover_map.tsv`, confirm `blocked=0`, then delete all 374 `.mjs` files atomically in one commit (GitHub is the backup).

## R16 Adapter Consolidation & Final 37-File Unblock Matrix (`50 -> 37`)
- **Collapsed 13/14 `src/adapters/*.mjs` files** (zero `src/selfhost/` blockers; 0 broken imports across all 37 remaining files after fixing 11 legacy relative imports missed in earlier merges):
  - `src/adapters/typescript.mjs` (+8: `typescript-fragments.mjs`, `typescript-diagnostics.mjs`, `typescript-types.mjs`, `typescript-http.mjs`, `typescript-lexical.mjs`, `typescript-cache.mjs`, `typescript-flow.mjs`, `typescript-zero-provider.mjs`; `persistentFiles` updated to `["typescript.mjs"]`).
  - `src/cli.mjs` (+4: `python-migration.mjs`, `typescript-zero-frontend.mjs`, `typescript-migration.mjs`, `typescript-migration-proof.mjs`; duplicate re-export `inspectPythonMigration,previewPythonMigration` removed).
  - `src/graph.mjs` (+1: `python.mjs`).
  - Callers updated: `src/mcp-stdio.mjs`, `test/incremental.test.mjs`, `test/migration.test.mjs`, `test/zero-dep-ts-frontend.test.mjs`, `test/zero-dep-ts-migration-smoke.test.mjs`.
  - Verified: `NODE_CHECK_ALL=37 FAILS=0`, `BROKEN_IMPORTS=0`, `GS_SRC_RETIRE_CHECK=PASS total=37 disk=37 root=36 stdlib=0 adapters=1`, `GS_SRC_CLUSTERS_GATE=PASS 9/9`, `GS_ZERO_LIBC_SEC_GATE=PASS`, `GS_RUNTIME_SELFTEST_GATE=PASS 17/17`, `GS_NATIVE_SELF_TEST=1270/1270_PASS`.
- **Exact remaining 37 files & unblock owners:**
  - **3 free Node-only hubs:** `src/cli.mjs`, `src/mcp-stdio.mjs`, `src/evolution.mjs`.
  - **1 unified TypeScript adapter:** `src/adapters/typescript.mjs` (retire once TypeScript Compiler API capture is replaced or moved out of `src/`).
  - **33 `src/selfhost/`-blocked root files** (all owned by sibling `c_6ff90519f70f2ff8` decoupling `src/selfhost/bootstrap-targets.mjs`, `src/selfhost/modules.mjs`, and `src/selfhost/describe.mjs`):
    - 7 direct imports in `bootstrap-targets.mjs`: `native-codegen.mjs`, `native-language.mjs` (also `describe.mjs`), `native-machine-linux-frontend.mjs`, `native-machine-linux.mjs`, `native-physical-buffer.mjs`, `native-python-codegen.mjs`, `native-record-buffer.mjs`.
    - 3 direct imports in `describe.mjs`: `native-proof.mjs`, `snapshot.mjs`, `zero-dep-schema.mjs`.
    - 14 metadata refs in `bootstrap-targets.mjs`: `native-affine.mjs`, `native-curve.mjs`, `native-index-search.mjs`, `native-layout.mjs`, `native-material.mjs`, `native-motion.mjs`, `native-ordered-page.mjs`, `native-path.mjs`, `native-primary-directory.mjs`, `native-raster-geometry.mjs`, `native-raster-pixels.mjs`, `native-raster.mjs`, `native-source-dictionary.mjs`, `native-vector.mjs`.
    - 9 metadata refs in `modules.mjs`: `graph.mjs`, `native-linear.mjs`, `native-module-index.mjs`, `native-parser-graph.mjs`, `native-parser.mjs`, `native-semantics.mjs`, `native-source-view.mjs`, `native-syntax.mjs`, `native-type-graph.mjs`.

## R17 Zero-Test Retirement & True Blocker Audit (`37 -> 34`)
- **Retired all 3 remaining zero-`test/*.mjs` root files** (`NODE_CHECK_ALL=34 FAILS=0`, `BROKEN_IMPORTS=0`, 5/5 gates PASS, `1270/1270_PASS`):
  - `src/native-type-graph.mjs` (deleted — 0 code callers anywhere; `src/selfhost/modules.mjs:35` is only a `scripts/legacy-archive/generated/` metadata string).
  - `src/native-source-dictionary.mjs` (merged into sole caller `src/native-source-view.mjs` and deleted).
  - `src/native-syntax.mjs` (merged into `src/native-semantics.mjs`, 5 callers updated: `evolution.mjs`, `native-codegen.mjs`, `native-parser-graph.mjs`, `native-parser.mjs`, `native-python-codegen.mjs`, and deleted).
- **Root-cause clarification:** the 23 metadata `output: "../scripts/legacy-archive/generated/native-*.mjs"` strings in `src/selfhost/{bootstrap-targets,modules}.mjs` are **not** `src/*.mjs` imports. Every single one of the **30 remaining non-hub root `src/*.mjs` files** has active **`test/*.mjs` callers** (`1` to `137` test files each; fenced by `c_ca188e3d2c37aa33`):
  - **20 files:** blocked **only** by `test/*.mjs` (0 `src/selfhost/` imports!).
  - **10 files:** blocked by `test/*.mjs` + direct `IMP`s in `src/selfhost/{bootstrap-targets,describe}.mjs` (`native-codegen`, `native-language`, `native-machine-linux-frontend`, `native-machine-linux`, `native-physical-buffer`, `native-python-codegen`, `native-record-buffer`, `native-proof`, `snapshot`, `zero-dep-schema`).
  - **3 free hubs:** `src/cli.mjs`, `src/mcp-stdio.mjs`, `src/evolution.mjs`.
  - **1 unified adapter:** `src/adapters/typescript.mjs`.
- **Unlock requirement to hit `<=4`:** once `c_ca188e3d2c37aa33` migrates or updates the `test/*.mjs` imports onto the 3 hubs / zero-libc gates, all 30 non-hub root files can be folded into `cli.mjs`/`mcp-stdio.mjs`/`evolution.mjs` (along with updating the 10 direct `IMP`s in `src/selfhost/{bootstrap-targets,describe}.mjs`).

## R18 10 Direct `IMP` Decouple Audit & `src/cli.mjs` Import Fix
- **Fixed 8 broken absolute imports in `src/cli.mjs:17-24`** (regression from R16 adapter merge): `"/native-layout.mjs"` → `"./native-layout.mjs"`, `"/native-visual-composition.mjs"` → `"./native-language.mjs"`, `"/native-vector.mjs"` → `"./native-vector.mjs"`, `"/native-motion.mjs"` → `"./native-motion.mjs"`, `"/native-affine.mjs"` → `"./native-affine.mjs"`, `"/native-raster-scene.mjs"` → `"./native-raster.mjs"` + `"./native-curve.mjs"` + `"../scripts/legacy-archive/generated/native-path.mjs"`, `"/native-material.mjs"` → `"./native-material.mjs"`, `"/native-raster-resolution.mjs"` → `"./native-raster.mjs"`.
- **`src/selfhost/*.mjs` count:** `3 -> 3` (`bootstrap-targets.mjs` 262 LOC `test=15`, `describe.mjs` 154 LOC `test=1`, `modules.mjs` 139 LOC `test=17` — 0 unblocked without touching fenced `test/*.mjs`).
- **Exact blockers on decoupling the 10 direct `IMP`s in `src/selfhost/{bootstrap-targets,describe}.mjs` (`0/10` safely decouplable right now):**
  1. Routing through `src/evolution.mjs` triggers top-level CLI Usage exit side effects from `src/mcp-stdio.mjs` / `src/cli.mjs` (which `evolution.mjs` imports).
  2. Live Node ESM import check also uncovered pre-existing circular TDZ in `src/native-language.mjs:23` (`ReferenceError: Cannot access 'nativePrimitives' before initialization`, from R15 merging into `evolution.mjs`).
  3. All 10 leaf modules remain directly imported by fenced `test/*.mjs` (`c_ca188e3d2c37aa33`, `1` to `137` test files each).
- **Recommended next step:** break the `evolution.mjs` ↔ `mcp-stdio.mjs`/`cli.mjs`/`native-language.mjs` circular TDZ by extracting pure ESM entrypoints or replacing `describeSelfhost`/`bootstrapTargets` consumers with pure-GS zero-libc cores (C-FREEZE: pure `.gs`, zero new `.c`), then delete all 30 non-hub root `.mjs` files + 3 `src/selfhost/*.mjs` once `c_ca188e3d2c37aa33` migrates `test/*.mjs`.

## Post-`20749f2e` Verified Status (`2026-12-25`)
- **`test/*.mjs`: `264 -> 3`** (`-261` retired; `test/native-event-cases.mjs` deleted with `0` repo callers). Remaining **3** protected tests: `native-zero-dependency-audit.test.mjs`, `native-relations.test.mjs`, `native-relations-constraints.test.mjs`.
- **`src/*.mjs`: `34`** (`33` root + `1` adapter `src/adapters/typescript.mjs`) — **`0` unblocked** (`0` held by `test/*.mjs`, all `34` held purely by internal `src/`-to-`src/` dependencies, led by `src/selfhost/bootstrap-targets.mjs`, `src/cli.mjs`, `src/evolution.mjs`, `src/graph.mjs`, `src/mcp-stdio.mjs`, `src/native-language.mjs`).
- **Lowest-caller root `src/*.mjs`** (1 code caller each): `src/native-physical-buffer.mjs` and `src/native-python-codegen.mjs` (both held solely by `src/selfhost/bootstrap-targets.mjs`).
- **`scripts/legacy-archive/*.mjs`: `72`** (`70` `generated/` + `2` top-level; `TEST_ONLY=0`).
