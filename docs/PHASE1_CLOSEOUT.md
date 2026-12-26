# Phase 1 Closeout & Tier 3 Parity Audit

**Status:** Phase 1 Tier 0 / Tier 1 / Tier 2 **100% CLOSED** (`54 -> 5` `.mjs` files on `origin/main`).
**Audit anchor:** `origin/main` (`e288c8973`), moratorium clean (`PHASE0_MORATORIUM_OK`, `elf_files=0` added).

## 1. Phase 1 `.mjs` Retirement Progress

| Wave / Commit | Scope | Deleted `.mjs` | Remaining on `origin/main` |
|---|---|---:|---:|
| Baseline (`0e4141f8b`) | `docs/PHASE1_MJS_CUTOVER_MATRIX.tsv` | — | **54** |
| `1b4525f9c` | Tier 0 zero-ref `.mjs` cleanup | 7 | 47 |
| `614f941fb` | Tier 2 `integration/*.mjs` via pure-GS zero-libc gate | 9 | 38 |
| `d6d051a41` | Tier 2 `src/*.mjs` wave 2 policy gates | 15 | 23 |
| `40ce013ac` | Tier 2 `src/*.mjs` wave 3 final 18 (`-61,461` lines) | 18 | **5** |

All 49 retired `.mjs` files across Tier 0, Tier 1, and Tier 2 are closed. The remaining 5 files are strictly **Tier 3** (`src/cli.mjs`, `src/mcp-stdio.mjs`, and 3 test oracle/helper fixtures) and are intentionally retained under Phase 1 closeout until Phase 2+ cutover completes.

## 2. Tier 3 Active Caller Matrix (`origin/main`)

| File | Size / Lines | `scripts/` | `package.json` | `.github/` | `test/` (code callers) | Pure-GS Equivalent / Guard |
|---|---:|---:|---:|---:|---:|---|
| `src/cli.mjs` | 2,399,541 B / 40,743 | 0 | 1 (`bin.gs-code`) | 0 | 0 | `scripts/gs` (49 subcommands), `std/gs_cli_router.gs` (12 canonical cmds, fail-closed router), `std/ir_core.gs` (AST/SSA/Region IR) |
| `src/mcp-stdio.mjs` | 1,480,101 B / 24,530 | 0 | 1 (`bin.gs-code-mcp`) | 0 | 0 | `scripts/gs mcp`, `std/io_contract.gs` (epoll/fd/rw/timeout contract), `integration/native-mcp-zero-libc/` |
| `test/fixtures/native-http-date.mjs` | 2,605 B / 44 | 0 | 0 | 0 | 0 | `test/helpers/zero-libc/gs_test_helpers_oracle_gs.gs` (modes 0–2), `test/pure-gs/test_http_date_guard.gs` |
| `test/helpers/mcp-elf-client.mjs` | 8,443 B / 249 | 0 | 0 | 0 | 0 | `test/helpers/zero-libc/gs_test_helpers_oracle_gs.gs` (modes 4–5), `test/pure-gs/test_mcp_client_env_guard.gs` |
| `test/helpers/raster-png-decode-elf.mjs` | 4,018 B / 104 | 0 | 0 | 0 | 0 | `test/helpers/zero-libc/gs_test_helpers_oracle_gs.gs` (mode 3), `test/pure-gs/test_raster_png_budget_guard.gs` |

*Notes:*
- `package.json` `scripts.*` entries already route to zero-libc ELFs (`integration/pkg-cli-gs/gs_pkg_cli.elf`, `integration/native-runtime-dispatch/gs_nr_dispatch.elf`, `integration/live-node-audit/gs_live_node_audit.elf`, `scripts/zero-libc-generators/gs_verify_zero_deps.elf`). Only `bin.gs-code` and `bin.gs-code-mcp` still point to `.mjs`.
- References inside `test/` for the 3 helper files are comment-only provenance headers inside their pure-GS replacement guards (zero runtime imports).

## 3. Pure-GS Parity Coverage Summary

- **`std/gs_cli_router.gs` (118 lines, 6,688 B):** 12 canonical subcommands (`build=1`, `verify=9`, `schema=11`, `cmd_id` 1..12), fail-closed flag bitmask (`danger_mask=960`, `no_verify=64`, `allow_libc=512`), argc/exit validators (codes `201..209`), and pure selftest `gs_cli_router_selftest`.
- **`std/io_contract.gs` (104 lines, 4,385 B):** pure-integer Linux x86_64 fd/epoll/read/write/timeout contract (`io_valid_fd`, `io_valid_rw_len`, `io_valid_buf_op`, `io_valid_timeout_ms`, `io_valid_epoll_op`, `io_valid_events_mask`, `io_classify_rw`).
- **`std/ir_core.gs` (128 lines, 6,990 B):** unified AST/SSA/Region IR validator (`ir_valid_kind`, `ir_is_data_kind`, `ir_is_semantic_kind`, `ir_valid_node`, `ir_ssa_check_def`, `ir_ssa_check_use`, `ir_ssa_check_phi`, error codes `101..112`).
- **`scripts/gs` (447 lines, 16,081 B):** 49 wired subcommands (`doctor`, `test`, `bench`, `seal`, `verify-deps`, `bootstrap`, `compile`, `autofix`, `parity`, `apps`, `new-service`, `contracts`, `verify-all`, `release-check`, `mcp`, `run`, `query`, `patch`, `cap`, `arena`, `dedup`, `rebuild-kernels`, `init`, `build`, `anticopy`, `record-lower`, `semantic-lower`, `topology-check`, `topology-prove`, `machine-prove`, `semantic-suite`, `semantic-diff`, `semantic-export`, `law-check`, `law-verify`, `trace-replay`, `proof-summary`, `map`, `xray`, `xray-impact`, `semantic-audit`, `impact`, `replay`, `effect-check`, `effect-bpf`, `sym-query`, `sym-patch`, `sym-replay`, `run-sandboxed`).
- **`test/helpers/zero-libc/gs_test_helpers_oracle_gs.gs` (100 lines, 4,711 B):** zero-libc oracle covering all 3 remaining test helper `.mjs` files (modes `0..5` + `mode=6` 10/10 selftest).

## 4. Tier 3 Cutover Readiness Checklist

- [x] Zero runtime callers in `scripts/` or `.github/` for all 5 Tier 3 `.mjs` files.
- [x] Pure-GS oracle guards exist for all 3 test helper/fixture `.mjs` files.
- [x] `package.json` `scripts.*` fully decoupled from `.mjs`.
- [ ] Cut over `package.json` `bin.gs-code` from `src/cli.mjs` once native `EF_PROC` / `EF_FS_RW` driver replaces remaining `node:*` CLI paths.
- [ ] Cut over `package.json` `bin.gs-code-mcp` from `src/mcp-stdio.mjs` once native stdio JSON-RPC / `EF_NET_TCP` loop reaches full tool parity.
- [ ] Retire the 3 test oracle `.mjs` files after final differential regression sign-off against `gs_test_helpers_oracle_gs.gs` (zero remaining callers).

## 5. Verification Gates

- `sh scripts/check-phase0-moratorium.sh --check-list` -> `PHASE0_MORATORIUM_OK` (`elf_files=0` in commit diff; 7 pre-existing allowlisted bootstrap `.elf` files remain tracked under `bootstrap/`).
- `sh scripts/gs-test-all.sh --dry-run` -> `SUMMARY: PASS=26 FAIL=0`.
