# Remaining Legacy Archive Unblock Map (`scripts/legacy-archive/`)

Snapshot date: `2026-12-25` (post-`bf820d47` P6 retirement of 10 `test/*.mjs` files + retirement of the 3 unblocked `TEST_ONLY` top-level scripts).

## Audit Summary (`72` Remaining Code Files)

| Category | Count | Owner / Unblock Path |
| --- | ---: | --- |
| Safe to delete right now (0 code callers) | **0** | `13` retired in `57124e0d` (`83 -> 70` in `generated/`) + `3` `TEST_ONLY` retired in `P7` (`5 -> 2` top-level). |
| Blocked by `src/*.mjs` (`c_e1cfd53cb433cfe4`) | **72** | `70` `generated/*.mjs` + `review-native-visual.mjs` + `revise-native-visual.mjs`. |
| Blocked by `test/*.mjs` only | **0** | `build-native-datetime.mjs`, `build-native-postgres.mjs`, `build-native-scram.mjs` **RETIRED**. |
| Blocked by other directories | **0** | None. |
| **Total** | **72** | `70` in `scripts/legacy-archive/generated/` + `2` top-level `.mjs` scripts. |

## Retired `TEST_ONLY` Top-Level Scripts (`3` files, `0` live repo callers)

- `scripts/legacy-archive/build-native-datetime.mjs` — unblocked by `bf820d47` (removed `native-clock-machine`, `native-datetime-wasm`, `native-datetime`).
- `scripts/legacy-archive/build-native-postgres.mjs` — unblocked by `bf820d47` (removed `native-postgres-integration`, `native-postgres`).
- `scripts/legacy-archive/build-native-scram.mjs` — unblocked by `bf820d47` (removed `native-authentication-modules`, `native-postgres-integration`, `native-scram-postgres`, `native-scram-wasm`, `native-scram`).

## Top-Level Visual Review Blockers (`2` files, Owned by `src/cli.mjs` + `integration/native-app/`)

- `scripts/legacy-archive/review-native-visual.mjs` → `src/cli.mjs`, `integration/native-app/visual-review.mjs`, `gs-agent.json`
- `scripts/legacy-archive/revise-native-visual.mjs` → `src/cli.mjs`, `integration/native-app/visual-knowledge.mjs`, `integration/native-app/visual-revision.mjs`, `gs-agent.json`

## Highest-Leverage `src/*.mjs` Unblock Targets (`70` `generated/*.mjs`)

| Caller (`src/`) | Legacy Files Referenced |
| --- | ---: |
| `src/selfhost/bootstrap-targets.mjs` | **39** |
| `src/selfhost/modules.mjs` | **29** |
| `src/cli.mjs` | **26** |
| `src/mcp-stdio.mjs` | **24** |
| `src/native-raster.mjs` | **11** |
| `src/evolution.mjs` | **11** |
| `src/native-language.mjs` | **6** |
| `src/native-machine-linux-frontend.mjs` | **5** |
| `src/native-machine-linux.mjs` | **5** |
| `src/native-parser-graph.mjs` | **5** |
| `src/native-curve.mjs` | **4** |
| `src/native-source-view.mjs` | **4** |
| `src/native-primary-directory.mjs` | **4** |

Ratchet gate: `selfhost-pure-gs/gates/legacy-archive/legacy_archive_ratchet_gate.elf` (16/16 checks, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`).
