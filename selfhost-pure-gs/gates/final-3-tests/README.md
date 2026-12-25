# Final 3 `test/*.test.mjs` Pure-GS Zero-Libc Gate

- Binary: `final_3_tests_gate.elf` (` B`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: ``
- ABI: framed 8B LE count (`16`) + `16 x i32` LE words (`--ordinal -1 --regions 1 --scalars 0 --geo 16,0,0 --region-result`)
- Verification: `FINAL_3_TESTS_GATE=PASS 29/29` under `env -i PATH=""`
- Companion gates: `GS_SRC_RETIRE_CHECK=PASS`, `GS_SRC_CLUSTERS_GATE=PASS 11/11`

## Caller Status of Remaining 3 `test/*.test.mjs` Files

None of the 3 files are called by `.github/workflows/ci.yml`, `.githooks/pre-commit`, `scripts/`, or `src/`. All 3 remain preserved until the closure-table cutover retires their rows:

1. `test/native-relations-constraints.test.mjs` — referenced only in `integration/core-tests-final-closure/src/gs_closure_table.h:135` (plus comments in `integration/tests-behavioral/gs_behav_relations*.gs`).
2. `test/native-relations.test.mjs` — referenced only in `integration/core-tests-final-closure/src/gs_closure_table.h:136` (plus comment in `integration/tests-behavioral/gs_behav_relations.gs`).
3. `test/native-zero-dependency-audit.test.mjs` — referenced only in `integration/core-tests-final-closure/src/gs_closure_table.h:218`.
