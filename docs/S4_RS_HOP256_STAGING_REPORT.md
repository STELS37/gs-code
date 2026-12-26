# S4 `rs_hop256` Staging Verification Report

**Task:** `GS-REBUILD-S4-AND-VERIFY-256-HOP-STAGE` (P0)  
**Continuation of:** `GS-COMPILER-TERNARY-AND-CHAIN-AUDIT-FIX` (`origin/main @ d032c99dc9c846d2aec28913349383e91ccf4d7d`, `rs_hop256` in `src/selfhost/record-emitter.gs`)  
**Host / Repo:** `de3:/srv/projects/gs-code` (checked out at `f3f3bf4d518f94952aa5cb07275e9ebaf2804d08`, `d032c99dc9c8` is ancestor)  
**Date:** 2026-12-26  
**Cutover Status:** **READY FOR AUTHORIZED SWITCHOVER WINDOW** (live `gs_driver_p3.elf` and `selfhost-pure-gs/gen/*` untouched)

## 1. Safety & Fence Verification

| Artifact | Live Baseline Size | Live Baseline SHA-256 | Modified? |
|---|---:|---|---|
| `selfhost-pure-gs/runtime/gs_driver_p3.elf` | 72,096 B | `dd7b224a8450ae926c139768a91bf15de72f8ba9f16ae31ab1109869c865f8e7` | No (unchanged) |
| `selfhost-pure-gs/bin/gs_driver_p3.elf` | 72,096 B | `dd7b224a8450ae926c139768a91bf15de72f8ba9f16ae31ab1109869c865f8e7` | No (unchanged) |
| `selfhost-pure-gs/gen/native-record-emitter-linux.elf` | 80,191 B | `6d7918c6408899c0fc924c700656c32703db9fa90b834bf8785bf0da9c03d24b` | No (unchanged) |

All builds, verifications, and rollback drills ran in an isolated `/tmp/gs-s4-rs-hop256-stage/` contour and were cleaned up afterward. Zero new `.c` files, zero `.bak*` files, zero git worktrees, and zero `--no-verify` flags were used.

## 2. Isolated Proto & S4 Self-Host Reproducibility

`gs_driver_p3_proto.elf` was rebuilt from `selfhost-pure-gs/runtime/gs_driver_p3.c` using the exact flags from `selfhost-pure-gs/runtime/build_and_test.sh` (`-ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os -Wall -Wextra -Werror` and `ld -static --no-dynamic-linker -s -nostdlib -e _start`).

Stage 4 (`src/selfhost/record-emitter.gs`) was bootstrapped across three generations (`gen1 -> gen2 -> gen3`) using `gs_driver_p3_proto.elf --det-compile`:

| Artifact | Size | SHA-256 | Timing | Match |
|---|---:|---|---:|---|
| `gs_driver_p3_proto.elf` | 72,096 B | `dd7b224a8450ae926c139768a91bf15de72f8ba9f16ae31ab1109869c865f8e7` | gcc 1,273.02 ms / ld 5.69 ms | Exact match vs live driver |
| `gen1/native-record-emitter-linux.elf` | 82,239 B | `f8968a0c3a12f11e3e9834a45ac9ff7f845729140e06a59540440b103462acb8` | 1,490.76 ms | Compiled by baseline S4 |
| `gen2/native-record-emitter-linux.elf` | 82,239 B | `0e22e5e2f799969140ab68e151397aac0af6e68043e6e5785efa8526c0de435b` | 2,105.07 ms | Compiled by `gen1` |
| `gen3/native-record-emitter-linux.elf` | 82,239 B | `0e22e5e2f799969140ab68e151397aac0af6e68043e6e5785efa8526c0de435b` | 1,890.42 ms | **Fixpoint 2/2 (`gen2 == gen3`)** |

Stack verification and fixed-point checks against `gs_driver_p3_proto.elf` + `GS_SELFHOST_GEN_DIR=gen2`:
- `--verify-stack --json`: `PASS` (`launcher_bytes=79069`, `launcher_zero_libc=1`, `stages_present=5`, `stages_zero_libc=5`, `s1_s5_bytes=630571`, `tc_fp=a9bf44b769aec5d8897db31e52351cb3ed45e3b087b9f94dafd13b3cb731f136`, `4.04 ms`).
- `--fixed-point --json`: `PASS` (`fp_matches=5/5`, `zero_libc_count=5`, `s1_s5_bytes=630571`, `elapsed_ms=3101`).

## 3. Verification Matrix Against Isolated Proto Stack

| Suite | Target Stack | Result | Key Metrics & SHA-256 |
|---|---|---|---|
| `scripts/verify-ternary-and-chain.py` | isolated `gen1->gen2->gen3` | **PASS** | `s4_sha256=0e22e5e2...`, `fixpoint=2/2`, `games=12/12`, `servers_and_db=18/18` |
| `scripts/verify-universal-game-exam.py` (default) | live driver + live gen | **PASS** | `det_rebuild=2/2`, `game_core.elf=82,746 B` (`158124cd...`), `selftest=8/8`, `neg=9/9`, `migration_v1_to_v2=PASS`, `replay=1200/1200` (`final_hash=990247305`), `p50=0.477 ms`, `p95=9.141 ms`, `p99=14.537 ms`, `max=43.825 ms`, `missed=7/1200` |
| `scripts/verify-universal-game-exam.py` (proto) | `gs_driver_p3_proto.elf` + `gen2` | **PASS** | `det_rebuild=2/2`, `game_core.elf=82,746 B` (`158124cd...` byte-identical to default), `selftest=8/8`, `neg=9/9`, `migration_v1_to_v2=PASS`, `replay=1200/1200` (`final_hash=990247305`), `p50=0.489 ms`, `p95=2.5 ms`, `p99=10.468 ms`, `max=27.272 ms`, `missed=1/1200` |
| Direct 10-term `&&` `game_core.gs` (no `g_valid_v1`) | baseline (`6d7918c6...`) | **FAIL (expected bug)** | `9/12`: `magic_999`, `magic_0`, `magic_neg` all returned `(0, 2)` instead of `(5, 0)`; `82,234 B` (`ea45029b...`), `820.35 ms` |
| Direct 10-term `&&` `game_core.gs` (no `g_valid_v1`) | `gs_driver_p3_proto.elf` + `gen2` (`0e22e5e2...`) | **PASS** | `12/12`, `det_2_of_2=true`, `82,234 B` (`1064cf23d32bf8ec03b3b035e318be1dc7eb5f4e41d5e116e262d033015d2133`), `849.76 ms` |
| `scripts/test-frame-abi-signed-i64-proto.py` (default) | live driver | **PASS** | `default_det=2/2`, `proto_det=2/2`, `default_ok=5/5`, `default_rc3=6/6`, `signed_i64=10/10`, `bytes=1859`, `default_sha=865edfebb52e92fe`, `proto_sha=7edae5fa229f55dd` |
| `scripts/test-frame-abi-signed-i64-proto.py` (proto) | `gs_driver_p3_proto.elf` + `gen2` | **PASS** | `default_det=2/2`, `proto_det=2/2`, `default_ok=5/5`, `default_rc3=6/6`, `signed_i64=10/10`, `bytes=1859`, `default_sha=865edfebb52e92fe`, `proto_sha=7edae5fa229f55dd` |

## 4. S3 Rollback Drill (Isolated Atomic Swap)

| Phase | Active Driver SHA-256 (prefix) | Active S4 SHA-256 (prefix) | Direct 10-term `magic_999` | Swap Time |
|---|---|---|---|---:|
| Baseline | `dd7b224a8450ae92` | `6d7918c6408899c0` | `[0, 2]` (bug reproduced) | — |
| Promote new proto | `dd7b224a8450ae92` | `0e22e5e2f7999691` | `[5, 0]` (fixed) | 3.19 ms |
| Rollback to baseline | `dd7b224a8450ae92` | `6d7918c6408899c0` | exact SHA-256 restored (`true`) | 2.61 ms |

## 5. Cutover Readiness & Rollback Plan

Promotion during the authorized switchover window only needs to replace `selfhost-pure-gs/gen/native-record-emitter-linux.elf` (updating `selfhost-pure-gs/gen/SHA256SUMS`), because `gs_driver_p3.elf` already rebuilds bit-identically (`dd7b224a...`).
- **Promote:** Rebuild `S4` to `0e22e5e2f799969140ab68e151397aac0af6e68043e6e5785efa8526c0de435b` (`82,239 B`, +2,048 B vs `80,191 B`), atomically swap into `selfhost-pure-gs/gen/native-record-emitter-linux.elf`, refresh `SHA256SUMS`, and verify `env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --fixed-point --json`.
- **Rollback:** Atomically restore `selfhost-pure-gs/gen/native-record-emitter-linux.elf` from git (`6d7918c6408899c0fc924c700656c32703db9fa90b834bf8785bf0da9c03d24b`) and refresh `SHA256SUMS` (verified < 3 ms swap in the drill above).
- **Follow-up after cutover:** Once `0e22e5e2...` is live in `selfhost-pure-gs/gen/`, the `g_valid_v1` workaround in `examples/universal-game-exam/game_core.gs` can optionally be simplified to the direct 10-term `&&` expression.

## 6. Cutover Readiness Addendum (2026-12-26)

Live `selfhost-pure-gs/runtime/gs_driver_p3.elf` (`dd7b224a...`), `selfhost-pure-gs/bin/gs_driver_p3.elf` (`dd7b224a...`), and `selfhost-pure-gs/gen/native-record-emitter-linux.elf` (`6d7918c6...`) remain **untouched** pending the owner switchover window.

All pre-cutover gates are green on `S4 gen2` (`0e22e5e2f799969140ab68e151397aac0af6e68043e6e5785efa8526c0de435b`):
- **Turnkey swap & rollback script:** `scripts/cutover-s4-rs-hop256.sh` (`--dry-run`, `--apply --confirm-owner-window`, `--rollback`, `GS_SELFHOST_GEN_DIR="$GEN_DIR"` post-swap/rollback checks, isolated `/tmp/` apply + hash-corruption auto-rollback verified to restore `6d7918c6...` and `SHA256SUMS`).
- **Multi-app parity (6/6):** All `apps/pure-gs/*/main.gs` (`greenchat`, `ledger`, `myvpn`, `office-managers-os`, `slteshka`, `tender`) match live baseline `6d7918c6...` byte-for-byte in size and `zero`/`nz` outputs (`+0 B` delta).
- **Direct 10-term `&&` game exam:** `scripts/verify-game-exam-direct-and-chain.py` PASS (`det_rebuild=2/2`, `selftest=8/8`, `neg=9/9`, `v1_boundary=12/12`, `final_hash=990247305`, `82,234 B`, `-512 B` vs `82,746 B`).
- **Persistent 1,200-tick session loop:** `scripts/verify-game-session-1200-direct.py` PASS (`det_rebuild=2/2`, `selftest=8/8`, `v1_boundary=12/12`, `25,677 B` / `0030766300e2...`, `1,200` ticks in `61.11 ms`, `p50=0.0295 ms`, `p95=0.1189 ms`, `p99=0.4927 ms`, `max=3.9692 ms`, `missed_16_7ms=0`, `final_hash=990247305`, `final_score=12`, `final_collisions=1`).
- **CI contract:** `s4-rs-hop256-cutover-contract`, `verify-game-exam-direct-and-chain`, and `verify-game-session-1200-direct` registered in `ci/mandatory-checks.json`.
