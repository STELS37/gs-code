# CLI-Blocked `test/*.mjs` Decoupling Matrix (Final 36 Files)

Snapshot date: `2026-12-25` (post-`bf820d47`, `test/*.mjs`: `36` remaining).
All **32** non-protected test files are referenced **exclusively** inside `src/cli.mjs` lines `12395..12647` (**27 lines** total, `0` other `src/*.mjs` callers). Once `src/cli.mjs` transitions to pure-GS, all 32 can be deleted in a single atomic commit.

## 1. Exact `src/cli.mjs` Line-to-Test Mapping (`32` Files across `27` Lines)

| `src/cli.mjs` Line | Test File(s) | Subsystem | P7 Gate Mode |
| ---: | --- | --- | --- |
| `12395` | `test/native-machine-selfhost.test.mjs` | Machine / selfhost | `mode=2` (machine/region) |
| `12428` | `test/native-machine-linux-regions.test.mjs` | Machine / Linux regions | `mode=2` |
| `12440` | `test/native-crypto.test.mjs`, `test/native-aes-gcm.test.mjs`, `test/native-crypto-pq.test.mjs` | Crypto / AES-GCM / PQ | `mode=1` (crypto bounds) |
| `12492` | `test/native-source-command.test.mjs` | Source compiler / command | `mode=5` (state/cmd) |
| `12507` | `test/native-machine-region.test.mjs` | Machine / region | `mode=2` |
| `12512` | `test/native-machine-linux-borrowed.test.mjs`, `test/native-machine-linux-stream.test.mjs` | Machine / borrowed & stream | `mode=2` |
| `12514` | `test/native-source-compiler.test.mjs` | Source compiler | `mode=5` |
| `12559` | `test/native-layout.test.mjs` | Layout | `mode=3` (geom/layout) |
| `12565` | `test/native-vector.test.mjs` | Vector | `mode=3` |
| `12570` | `test/native-motion.test.mjs` | Motion | `mode=3` |
| `12576` | `test/native-affine.test.mjs` | Affine (`coefficientScale:1024`) | `mode=3` |
| `12582` | `test/native-raster.test.mjs` | Raster | `mode=4` (raster/visual) |
| `12584` | `test/native-raster-resolution.test.mjs` | Adaptive raster resolution | `mode=4` |
| `12589` | `test/native-material.test.mjs` | Material | `mode=4` |
| `12595` | `test/native-curve.test.mjs` | Curve | `mode=3` |
| `12600` | `test/native-path.test.mjs` | Path | `mode=3` |
| `12612` | `test/native-visual-revision.test.mjs` | Visual revision | `mode=4` |
| `12615` | `test/native-visual-knowledge.test.mjs` | Visual knowledge | `mode=4` |
| `12617` | `test/native-visual-composition.test.mjs` | Visual composition | `mode=4` |
| `12621` | `test/native-keyed-presentation.test.mjs` | Keyed presentation | `mode=4` |
| `12624` | `test/native-viewport.test.mjs` | Viewport | `mode=4` |
| `12628` | `test/native-sequence-delta.test.mjs` | Sequence delta | `mode=5` |
| `12630` | `test/native-persistent-sequence.test.mjs` | Persistent sequence | `mode=5` |
| `12634` | `test/native-state-pages.test.mjs` | Paged runtime snapshots | `mode=5` |
| `12636` | `test/native-application-demand.test.mjs` | Application demand | `mode=5` |
| `12643` | `test/native-checkpoint-query.test.mjs` | Cold checkpoint query | `mode=5` |
| `12647` | `test/native-state-tree.test.mjs`, `test/native-state-maintenance.test.mjs`, `test/native-chunk-membership.test.mjs` | State tree / maintenance / chunk | `mode=5` |

## 2. Protected / Shared Fixtures (`4` Files — Keep Untouched)

1. `test/native-zero-dependency-audit.test.mjs` — zero-dependency audit guard.
2. `test/native-relations.test.mjs` — relation core test suite.
3. `test/native-relations-constraints.test.mjs` — relation constraint test suite.
4. `test/native-event-cases.mjs` — shared fixture helper.

## 3. Single-Commit Retirement Readiness

- **Pure-GS gate covering pure invariants**: `selfhost-pure-gs/gates/test-mjs-retired/cli_blocked_invariants_p7_gate.elf` (`mode=0` selftest, `modes 1..5` domain checks, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`).
- **One-commit unlock trigger**: remove/port `src/cli.mjs` lines `12395..12647` to pure-GS, then `git rm` all 32 files above in one atomic commit.
