# Remaining Legacy Archive Unblock Map (`scripts/legacy-archive/`)

Snapshot date: `2026-12-25` (audited directly against `origin/main` @ `a4080a86`, post-`57124e0d` retirement of 13 uncalled `.mjs` files and post-`a4080a86` retirement of 45 `test/*.mjs` files).

## Audit Summary (`75` Remaining Code Files, `3,194` Scanned Repo Files)

| Category | Count | Owner / Unblock Path |
| --- | ---: | --- |
| Safe to delete right now (0 code callers) | **0** | Already retired in `57124e0d` (`83 -> 70` in `generated/`). |
| Blocked by `src/*.mjs` (`c_e1cfd53cb433cfe4`) | **72** | `70` `generated/*.mjs` + `review-native-visual.mjs` + `revise-native-visual.mjs`. |
| Blocked by `test/*.mjs` only (`c_ca188e3d2c37aa33`) | **3** | Decouple the `test/*.test.mjs` callers listed below onto pure-GS ELF64 binaries. |
| Blocked by other directories | **0** | None. |
| **Total** | **75** | `70` in `scripts/legacy-archive/generated/` + `5` top-level `.mjs` scripts. |

Remaining `.mjs` outputs in `src/selfhost/stdlib-targets-manifest.json`: **3** (`native-png.mjs`, `native-png-linux.mjs`, `native-raster-image.mjs`).

## Test-Only Blockers (`3` files, Owned by `test/*.mjs`)

- `scripts/legacy-archive/build-native-datetime.mjs` → `test/native-clock-machine.test.mjs`, `test/native-datetime-wasm.test.mjs`, `test/native-datetime.test.mjs`
- `scripts/legacy-archive/build-native-postgres.mjs` → `test/native-postgres-integration.test.mjs`, `test/native-postgres.test.mjs`
- `scripts/legacy-archive/build-native-scram.mjs` → `test/native-authentication-modules.test.mjs`, `test/native-postgres-integration.test.mjs`, `test/native-scram-postgres.test.mjs`, `test/native-scram-wasm.test.mjs`, `test/native-scram.test.mjs`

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
