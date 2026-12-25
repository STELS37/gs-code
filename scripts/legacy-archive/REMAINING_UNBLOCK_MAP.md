# Remaining Legacy Archive Unblock Map (`scripts/legacy-archive/`)

Snapshot date: `2026-12-25` (post-`57124e0d` retirement of 13 uncalled `.mjs` files).

## Audit Summary (`75` Remaining Code Files)

| Category | Count | Owner / Unblock Path |
| --- | ---: | --- |
| Safe to delete right now (0 code callers) | **0** | Already retired in `57124e0d` (`83 -> 70` in `generated/`). |
| Blocked by `src/*.mjs` (`c_e1cfd53cb433cfe4`) | **71** | Retarget `src/selfhost/bootstrap-targets.mjs`, `src/selfhost/modules.mjs`, `src/cli.mjs`, `src/mcp-stdio.mjs` to pure-GS ELF64 outputs. |
| Blocked by `test/*.mjs` only (`c_ca188e3d2c37aa33`) | **4** | Decouple the `test/*.test.mjs` callers listed below onto pure-GS ELF64 binaries. |
| Blocked by other directories | **0** | None. |
| **Total** | **75** | `70` in `scripts/legacy-archive/generated/` + `5` top-level `.mjs` scripts. |

## Test-Only Blockers (`4` files, Owned by `test/*.mjs`)

- `scripts/legacy-archive/build-native-datetime.mjs` → `test/native-clock-machine.test.mjs`, `test/native-datetime-wasm.test.mjs`, `test/native-datetime.test.mjs`
- `scripts/legacy-archive/build-native-postgres.mjs` → `test/native-postgres-integration.test.mjs`, `test/native-postgres.test.mjs`
- `scripts/legacy-archive/build-native-scram.mjs` → `test/native-authentication-modules.test.mjs`, `test/native-postgres-integration.test.mjs`, `test/native-scram-postgres.test.mjs`, `test/native-scram-wasm.test.mjs`, `test/native-scram.test.mjs`

## Highest-Leverage `src/*.mjs` Unblock Targets (`71` files)

Retiring imports in these top 6 `src/` files unlocks the vast majority of the remaining `generated/*.mjs` archive:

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

Note: a single legacy file can be imported by multiple callers, so per-caller counts overlap.
