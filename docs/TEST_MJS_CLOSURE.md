# Closure Audit for the Remaining 3 `test/*.mjs` Fixtures

Updated on `de3:/srv/projects/gs-code/` against `origin/main @ c4b23839` (post-`W19 @ 88112d15`, 2026-12-25).
No `.mjs`, `.sh`, `.c`, `src/selfhost/*.gs`, or frozen `SHA256SUMS` modified; `stdio-fixture.mjs` not restored.

## 1. Frozen Registry & Runtime Closure Lock

- `integration/core-tests-final-closure/src/SHA256SUMS` (`3/3 OK`) pins `gs_closure_table.h` (`22dfdbec26f9bcfc5469317124235efa1ee6e13efc440c46a5513c2edc980371`), a **static historical snapshot** (`CLOSURE_GRAND_TOTAL=352, CLOSURE_PREV_COUNT=133, CLOSURE_COUNT=219, CLOSURE_DET_COUNT=215, CLOSURE_EXT_COUNT=4, TOTAL_BYTES=2866546, TOTAL_TESTS=1737, TOTAL_ASSERTS=14505`).
  - line 135: `{"native-relations-constraints.test.mjs", "native_core", 34819u, 18u, 163u, "4dc61dd0b107272b", 0u},`
  - line 136: `{"native-relations.test.mjs", "native_core", 7052u, 4u, 34u, "d4c5ddf6cd1b3221", 0u},`
  - line 218: `{"native-zero-dependency-audit.test.mjs", "native_core", 6604u, 3u, 13u, "813475c6e5739c3d", 0u},`
- `integration/core-tests-final-closure/build_all.sh` does **not** include an in-repo generator for `gs_closure_table.h` (`MISSING src/gs_closure_table.h (run offline generator manually)`).
- `gs_core_tests_final_closure.elf` verifies the embedded constants and does **not** open `test/*.mjs` at runtime.
- `integration/native-runtime-closure/src/gs_native_runtime_closure.elf` also contains binary references matching `native-relations`.

## 2. Live Status of the 3 Remaining `test/*.mjs` Files (`origin/main @ c4b23839`)

| File | `node --test` | Root Cause (Verified) | Pure-GS Behavioral Coverage | Decision |
|---|---|---|---|---|
| `test/native-zero-dependency-audit.test.mjs` | **1/3 PASS, 2/3 FAIL** | #1 `PASS` (0 npm deps); #2 `E_MISSING_FILE`: `integration/greenchat/dispute-rules.gs` absent from `git log --all` and `/srv/projects/` (maxdepth 4); #3 **W19 progress**: `ERR S1` cleared, now `FIXED-POINT MISMATCH for native-source-inventory-builder-linux.elf` | **Core ported** in `integration/tests-behavioral/gs_behav_zero_dep_audit.{gs,elf}` (`10,227 B`, 3 suites / 19 assertions incl. full 10-code `-4..5` matrix; pinned in `gs_behav_master_gate_pure.elf` `7,955 B` `44/44`) | **Keep** (protected audit guard) |
| `test/native-relations.test.mjs` | **FAIL** | `ERR_MODULE_NOT_FOUND`: `scripts/dev-js-tests/stdio-fixture.mjs` (retired in `f20c864a`) | **Core ported** in `integration/tests-behavioral/gs_behav_relations.{gs,elf}` (`7cf661d0`, `14,499 B`, 6 suites / 31 assertions) | **Keep until full parity / explicit retirement** |
| `test/native-relations-constraints.test.mjs` | **FAIL** | `ERR_MODULE_NOT_FOUND`: `scripts/dev-js-tests/stdio-fixture.mjs` (retired in `f20c864a`) | **Expanded pure-GS behavioral coverage**: `gs_behav_relations.{gs,elf}` + `gs_behav_relations_constraints.{gs,elf}` (`19,635 B`, 8 suites / 48 assertions; combined **14 suites / 79 assertions**) | **Keep until full parity / explicit retirement** |

## 3. W19 Progress Note (`test/native-zero-dependency-audit.test.mjs` Test #3)

- **Pre-W19 (`d0b72838`)**: `zero-dep bootstrap failed: ERR S1`
- **Post-W19 (`c4b23839`, includes `88112d15`)**: `zero-dep bootstrap failed: FIXED-POINT MISMATCH for native-source-inventory-builder-linux.elf`

Test #3 now clears Stage 1 and pinpoints a single binary fixed-point mismatch in the compiler lane (`c_6ff90519f70f2ff8`).

## 4. Safe Retirement Requirements

1. **Test #2 (`dispute-rules.gs`)**: Not recoverable from `git log --all` or `/srv/projects/` on `de3`. Either supply the upstream file from GreenChat or explicitly approve replacing the test fixture with a committed `.gs` file matching all 10 verdict/error codes (`-4..5`).
2. **Test #3 (`bootstrap fixed-point`)**: Resolve `FIXED-POINT MISMATCH for native-source-inventory-builder-linux.elf` in the compiler lane (`src/selfhost/*` / `selfhost-pure-gs/gen`).
3. **`native-relations*.test.mjs`**: `gs_behav_relations.elf` (`7cf661d0`, 6 suites / 31 assertions, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `SHA256SUMS 13/13 OK`) now covers the core positive + fail-closed invariants. Because `gs_closure_table.h` is a frozen historical snapshot (no in-repo generator) and the original `.mjs` held 197 assertions across 22 tests, do **not** edit `gs_closure_table.h` in-place; either retire both broken `.mjs` by explicit owner decision once remaining assertions are accepted, or complete the remaining ports into `integration/tests-behavioral/`.
