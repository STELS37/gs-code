# Local Continuous Evolution Activation Path

Status: **LOCAL-ONLY** (does NOT touch production R17, `/usr/local/bin/*`, or fenced services).
Implements Master Plan §2, §3, and §11 (`GS-MASTER-CI-DECLARATIVE-CATALOG-AND-ACTIVATION`).

## 1. Verified Current State on `de3` (2026-12-26)

| Layer | Path | Observed State |
| :--- | :--- | :--- |
| Installed CLI | `/usr/local/bin/gs-code` | Symlink -> `../lib/node_modules/gs-code/src/cli.mjs` (`package.json` v`0.5.0`, Node `.mjs` scripts; not wired to pure-GS `gs_pkg_cli.elf`) |
| Installed MCP | `/usr/local/bin/gs-code-mcp` | Symlink -> `../lib/node_modules/gs-code/src/mcp-stdio.mjs` |
| Repo `package.json` | `/srv/projects/gs-code/package.json` | v`0.5.0`, wired to `./integration/pkg-cli-gs/gs_pkg_cli.elf` |
| Bootstrap seed | `bootstrap/gs-seed.x86_64.elf` | 72,096 B, tracked seed binary |
| Stage gate | `selfhost-pure-gs/bin/gs_compile_stage_gate_w5.elf` | Present in `selfhost-pure-gs/bin/` |
| Proof receipt CLI | `scripts/gs-proof-receipt.py` | Compiles `std/proof_receipt.gs` in `/tmp/`, emits/verifies `PRC1` receipts |
| Native commits | `/srv/projects/gs-code-native/commits/` | `0000000000000000.json` .. `0000000000000010.json` (11 commits) |
| `rev8` / `GS 6570` | (not found in `/srv/projects/gs-code/` or `/usr/local/bin/`) | No literal `rev8` or `GS 6570` directory/binary was present on `de3` during this audit; activation therefore binds to explicit version labels + SHA-256 digests without assuming an unverified path. |

## 2. Declarative Mandatory CI Catalog

Old `.github/workflows/ci.yml` at `09d0a9f8a` had **7,625 lines / 2,330 named steps** (`1,780` wave/legacy bundle steps + `550` non-wave steps). Commit `ee4534f72` collapsed it to **33 lines / 2 named steps** calling `scripts/gs-test-all.sh`, which used optional `[ -x ... ] &&` / `if [ -f ... ]` guards that could silently skip missing checks and report false green.

- Single source of truth: `ci/mandatory-checks.json`
- Fail-closed validator: `scripts/verify-mandatory-catalog.py`
  - Fails (non-zero exit) on missing/empty required fields (`id`, `source`, `tool`, `inputs`, `dependencies`, `expected_result`, `real_failure_mode`), duplicate `id`, missing/non-executable `tool`, missing `inputs`, or any uncatalogued `scripts/test-*.{py,sh}` on disk.
  - Self-test: `python3 scripts/verify-mandatory-catalog.py --self-test` (proves negative cases fail closed inside `/tmp/`).
- Wired into `scripts/gs-test-all.sh` as mandatory step `0` so missing checks abort before reporting green.

## 3. Local Atomic Activation Receipt Chain

`scripts/gs-local-activate.py` implements the safe local activation state machine inside an isolated `--state-dir` (default `/tmp/gs-local-activation/`):

```
Proposed -> Verified -> Accepted -> Built -> Admitted -> Activated -> Confirmed
                                                                \-> HOLD/Rollback
```

Each receipt (`<state-dir>/receipts/<idempotency_key>.json`) binds:
- `source`: git commit or source identifier
- `proof`: digest of the mandatory-catalog / proof verification run
- `artifact`: staged local path + SHA-256
- `consumer`: logical local consumer name
- `prev_version` / `new_version`: version before and after switch
- `idempotency_key`: deduplicates retries after lost responses (no duplicate writes, returns committed receipt with `idempotent_replay: true`)
- `independent_confirming_request`: fresh subprocess probe against the activated symlink (`{ACTIVE}`) verifying exit code `0`

Switch and rollback semantics:
1. Artifact is copied into `<state-dir>/versions/<consumer>/<new_version>/`.
2. Symlink `<state-dir>/current-<consumer>` is switched atomically via temp symlink + POSIX `os.replace()`.
3. Independent confirming request runs against `<state-dir>/current-<consumer>`.
4. If the probe exits non-zero, `current-<consumer>` is atomically switched back to `prev_target` (or removed if none existed) and the receipt records `state: "ROLLBACK"`, `rolled_back: true`.
5. Receipt JSON is persisted atomically via temp file + `fsync()` + `os.replace()`.

Self-test: `python3 scripts/gs-local-activate.py --self-test` (verifies `v1 -> v2`, idempotent replay, and `v3` failing probe auto-rollback to `v2`).
