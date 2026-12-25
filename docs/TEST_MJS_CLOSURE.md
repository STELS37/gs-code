# Closure Audit for the Remaining 3 `test/*.mjs` Fixtures

Verified on `de3:/srv/projects/gs-code/` against `origin/main` (`d0b72838`, 2026-12-25).
No `.mjs` files deleted, no `stdio-fixture.mjs` restored, no `src/selfhost/*.gs` or `scripts/*.sh` modified, and frozen `integration/core-tests-final-closure/src/gs_closure_table.h` left untouched (`SHA256SUMS 3/3 OK`).

## 1. Frozen Registry Lock

`integration/core-tests-final-closure/src/SHA256SUMS` (`3/3 OK`) pins:

- `gs_closure_table.h` (`22dfdbec26f9bcfc5469317124235efa1ee6e13efc440c46a5513c2edc980371`)
  - line 135: `{"native-relations-constraints.test.mjs", "native_core", 34819u, 18u, 163u, "4dc61dd0b107272b", 0u},`
  - line 136: `{"native-relations.test.mjs", "native_core", 7052u, 4u, 34u, "d4c5ddf6cd1b3221", 0u},`
  - line 218: `{"native-zero-dependency-audit.test.mjs", "native_core", 6604u, 3u, 13u, "813475c6e5739c3d", 0u},`
- `gs_core_tests_final_closure.elf: OK`
- `gs_core_tests_final_closure.gs: OK`

Do **not** edit `gs_closure_table.h` in-place; regenerate it only inside a dedicated closure release that updates `SHA256SUMS` and rebuilds `gs_core_tests_final_closure.elf` atomically.

## 2. Status of the 3 Remaining `test/*.mjs` Files

| File | `node --test` | Root Cause | Pure-GS Behavioral Replacement | Decision |
|---|---|---|---|---|
| `test/native-zero-dependency-audit.test.mjs` | **1/3 PASS, 2/3 FAIL** | #1 `PASS` (0 external npm deps); #2 missing `integration/greenchat/dispute-rules.gs`; #3 `gs-selfhost-bootstrap.sh` exits `1` (`ERR S1`) | Partial (bootstrap covered by `gs_driver_p3.elf --bootstrap`) | **Keep** (protected audit guard) |
| `test/native-relations.test.mjs` | **FAIL** | `ERR_MODULE_NOT_FOUND`: `scripts/dev-js-tests/stdio-fixture.mjs` (retired in `f20c864a`) | **None** in `integration/tests-behavioral/` (only benchmarks in `integration/native-bench-zero-libc/bench_relations.{gs,elf}`) | **Keep until pure-GS behavioral port lands** |
| `test/native-relations-constraints.test.mjs` | **FAIL** | `ERR_MODULE_NOT_FOUND`: `scripts/dev-js-tests/stdio-fixture.mjs` (retired in `f20c864a`) | **None** in `integration/tests-behavioral/` (only benchmarks in `integration/native-bench-zero-libc/bench_relation_*.{gs,elf}`) | **Keep until pure-GS behavioral port lands** |

## 3. Exact Safe Retirement Plan for `native-relations*.test.mjs`

1. Port the behavioral assertions (`4` tests / `34` assertions from `native-relations.test.mjs` and `18` tests / `163` assertions from `native-relations-constraints.test.mjs`) into pure-GS zero-libc ELF64 suites under `integration/tests-behavioral/` (do **not** restore `scripts/dev-js-tests/stdio-fixture.mjs`).
2. Verify `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""` and record checksums.
3. Delete `test/native-relations.test.mjs` and `test/native-relations-constraints.test.mjs`.
4. Atomically regenerate `integration/core-tests-final-closure/src/gs_closure_table.h`, rebuild `gs_core_tests_final_closure.elf`, and update `integration/core-tests-final-closure/src/SHA256SUMS`.

## 4. Proposed Fixes for `test/native-zero-dependency-audit.test.mjs` (Not Applied)

### Test #2 (`GS_ERR|E_MISSING_FILE|integration/greenchat/dispute-rules.gs:1:1|check_source_file_path`)

`integration/greenchat/dispute-rules.gs` is absent from `origin/main` (current `integration/greenchat/` contains only `greenchat-resident-rpc.gs` and `zero-libc/evm-fee-components/*`). Either restore `integration/greenchat/dispute-rules.gs` from its upstream GreenChat source or update the test target:

```diff
--- a/test/native-zero-dependency-audit.test.mjs
+++ b/test/native-zero-dependency-audit.test.mjs
@@ -79,7 +79,7 @@
   const out1 = join(dir, "dispute-1.elf");
   const out2 = join(dir, "dispute-2.elf");
   const args = [
-    "integration/greenchat/dispute-rules.gs",
+    "integration/greenchat/<restored-or-committed-fixture>.gs",
     out1,
     "--regions", "1",
```

(Only swap the fixture path if the replacement file preserves the 10 distinct verdict/error codes `-4..5` verified by `dispute_rule_evaluate`.)

### Test #3 (`zero-dep bootstrap failed: ERR S1`)

`scripts/gs-selfhost-bootstrap.sh` is a 5-line wrapper delegating directly to:

```sh
exec "$ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf" --bootstrap "${GS_SELFHOST_SEED_DIR:-$ROOT/selfhost-pure-gs/gen}"
```

Per `docs/zero-dep-ts-frontend-wave18.md:44`, this is a pre-existing compiler-lane mismatch (`--geo 262144,131072,0` vs Wave 17/18 builder geometry in `src/selfhost/*` / `selfhost-pure-gs/gen`). Fix must be landed in the compiler lane (`c_6ff90519f70f2ff8`), not by modifying `scripts/gs-selfhost-bootstrap.sh` or weakening the test assertion.
