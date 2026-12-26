# Shell Retirement Map (`scripts/*.sh` -> Pure `.gs` Zero-Libc ELF64)

Verified live on `de3:/srv/projects/gs-code/scripts/` (`2026-12-25`).  
Directive: do **not** patch `.sh` wrappers — delete obsolete `.sh` and replace directly with deterministic pure `.gs` zero-libc ELF64 binaries once required `ABI v2` syscalls or fenced-caller flips land.

## Summary Counts (`68 -> 65`, `3` deleted, `15,609 LOC`)

| Category | Count | Status |
|---|---:|---|
| `gs-*.sh` (core builders, runners, CLI tools) | 35 | Live — `1` deleted (`gs-legacy-decouple-audit.sh` 157 LOC -> `gs_legacy_decouple_audit.elf`) |
| `test-*.sh` (E2E & regression tests) | 21 | Live — `2` deleted (`test-zero-node-all.sh` 15 LOC, `test-symbol-edit-rebuild.sh` 76 LOC) |
| `verify-/check-*.sh` (gates & index checks) | 5 | Live — migrate with `gs-verify-all` ELF |
| `other` (`build-pure-gs.sh`, `bench-mcp-zero-libc.sh`, `generate-docs.sh`, etc.) | 4 | Live — 2–9 callers each |
| **Total `scripts/*.sh`** | **65** | **`LIVE=61`, `ZERO_CODE_CALLER=4` (`15,609 LOC`)** |

## Retired / Deleted (`3` — `248 LOC` eliminated)

1. **`scripts/test-zero-node-all.sh`** (`15 LOC`, `e8e31d4b`) — **DELETED**. Direct replacement: `./scripts/zero-libc-generators/gs_test_zero_node_runner.elf --root .`.
2. **`scripts/test-symbol-edit-rebuild.sh`** (`76 LOC`) — **DELETED**. Zero live code callers (1 doc ref: `docs/FRAME_ABI_MYVPN_PARITY.md:66`). Contract absorbed into `selfhost-pure-gs/gates/sh-retired/symbol_edit_rebuild_gate.elf`.
3. **`scripts/gs-legacy-decouple-audit.sh`** (`157 LOC`) — **DELETED** (W18/W19 cutover). Zero live code callers. Direct pure-GS zero-libc replacement: `./selfhost-pure-gs/gates/sh-retired/gs_legacy_decouple_audit.elf <archive_dir> <archive_sub_dir> <src_dir> <test_dir>` (`11,600 B`, `sha256=be320d5174bc7cfe97eafd4532a7fec1bc03851b849c539e8973e79a5ccdc10f`, `sys_mmap_rw`/`sys_openat`/`sys_getdents64`/`buf_byte`/`buf_set_byte`).
4. **`scripts/gs-resolve-ordinal.sh`** (`10 LOC`) — **DELETED**. Callers repointed directly to `scripts/pure-gs/gs_resolve_ordinal.elf` (`test-skip-abi-wave1-high-arity.sh` x4, `test-skip-abi-wave3-text-ret.sh` x2).
5. **`scripts/gs-release-check.sh`** (`20 LOC`) — **DELETED**. Callers repointed directly to `scripts/pure-gs/gs_release_seal.elf --root ...` (`scripts/gs`, `.github/workflows/gs-verify-all.yml`).
6. **`scripts/generate-docs.sh`** (`23 LOC`) — **DELETED**. Zero live code callers; backed by `scripts/zero-libc-generators/{gs_verify_release_gate,gs_verify_examples_manifests,gs_generate_docs}.elf`.
7. **`scripts/gs-arena-bench.sh`** (`24 LOC`) — **DELETED**. Zero live code callers; backed by `integration/scripts-zero-py/gs_std_sem_index.elf` and `integration/final-zero-legacy/gs_agentic_arena.elf`.
   - Verified by pure-GS zero-libc gate `scripts/pure-gs/gs_retired_wrappers_gate.elf` (`3,315 B`, `DET=true`, `sha256=27fa208b21f69477690d5cc7322d2a2ad43aaa05d3c9c44ad715309d3af1bf03`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `RWG_PARITY=8/8 PASS`).
8. **`scripts/bench-mcp-zero-libc.sh`** (`82 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH2`). Zero live code callers; replaced by `scripts/pure-gs/gs_bench_mcp_zero_libc.elf`.
9. **`scripts/test-gs-patch-law-rollback.sh`** (`52 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH2`). Zero live code callers; replaced by `scripts/pure-gs/gs_test_patch_law_rollback.elf`.
10. **`scripts/test-gs-patch-replay-rollback.sh`** (`108 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH2`). Zero live code callers; replaced by `scripts/pure-gs/gs_test_patch_replay_rollback.elf`.
11. **`scripts/test-pillar5-cli-e2e.sh`** (`68 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH2`). Caller repointed in `scripts/gs-verify-all.sh` to `scripts/pure-gs/gs_test_pillar5_cli_e2e.elf`.
12. **`scripts/test-gs-symstore-repl.sh`** (`81 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH2`). Caller repointed in `scripts/gs-doctor.sh` to `scripts/pure-gs/gs_test_symstore_repl.elf`.
13. **`scripts/test-cap-bpf-standalone.sh`** (`141 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH3`). Zero live code callers; replaced by `scripts/pure-gs/gs_test_cap_bpf_standalone.elf`.
14. **`scripts/test-gs-symbol-store.sh`** (`173 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH3`). Zero live code callers; replaced by `scripts/pure-gs/gs_test_gs_symbol_store.elf`.
15. **`scripts/test-gs-incremental-cache.sh`** (`132 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH4`). Zero live code callers; replaced by `scripts/pure-gs/gs_test_gs_incremental_cache.elf`.
16. **`scripts/test-cap-io-runtime.sh`** (`134 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH4`). Zero live code callers; replaced by `scripts/pure-gs/gs_test_cap_io_runtime.elf`.
17. **`scripts/test-cap-io-e2e.sh`** (`153 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH4`). Zero live code callers; replaced by `scripts/pure-gs/gs_test_cap_io_e2e.elf`.
18. **`scripts/test-shift1-bitwise-frame-abi.sh`** (`110 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH5`). Caller repointed in `scripts/gs-doctor.sh` to `scripts/pure-gs/gs_test_shift1_bitwise_frame_abi.elf`.
19. **`scripts/test-symbol-store.sh`** (`130 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH5`). Caller repointed in `scripts/gs-doctor.sh` to `scripts/pure-gs/gs_test_symbol_store.elf`.
20. **`scripts/test-native-authoring.sh`** (`179 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH5`). Caller repointed in `scripts/gs-doctor.sh` to `scripts/pure-gs/gs_test_native_authoring.elf`.
21. **`scripts/test-gs-symstore-e2e.sh`** (`192 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH5`). Caller repointed in `scripts/gs-doctor.sh` to `scripts/pure-gs/gs_test_gs_symstore_e2e.elf`.
22. **`scripts/test-modular-inc-s2s4.sh`** (`220 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH5`). Caller repointed in `scripts/gs-doctor.sh` to `scripts/pure-gs/gs_test_modular_inc_s2s4.elf`.
23. **`scripts/test-skip-abi-wave1-high-arity.sh`** (`197 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH5`). Caller repointed in `scripts/gs-doctor.sh` to `scripts/pure-gs/gs_test_skip_abi_wave1_high_arity.elf`.
24. **`scripts/test-record-view-bitfield.sh`** (`376 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH6`). Zero live code callers; replaced by `scripts/pure-gs/gs_test_record_view_bitfield.elf`.
25. **`scripts/test-skip-abi-wave3-text-ret.sh`** (`82 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH6`). Caller repointed in `scripts/gs-doctor.sh` to `scripts/pure-gs/gs_test_skip_abi_wave3_text_ret.elf`.
26. **`scripts/test-skip-abi-wave2-nints.sh`** (`108 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH6`). Caller repointed in `scripts/gs-doctor.sh` to `scripts/pure-gs/gs_test_skip_abi_wave2_nints.elf`.
27. **`scripts/test-cap-runtime-full.sh`** (`148 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH6`). Caller repointed in `scripts/gs-doctor.sh` to `scripts/pure-gs/gs_test_cap_runtime_full.elf` (with `ROOT=/srv/projects/gs-code`).
28. **`scripts/gs-symstore-build.sh`** (`247 LOC`) — **DELETED** (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH6`). Caller repointed in `scripts/gs-doctor.sh` to `scripts/pure-gs/gs_symstore_build_verify.elf`.

## Remaining Thin Shims (`3` — Blocked on Fenced Callers)

| Thin Shim | LOC | Fenced Callers Blocking Immediate Deletion |
|---|---:|---|
| `scripts/gs-zero-node-doctor.sh` | 5 | `scripts/zero-libc-generators/gs_test_zero_node_runner.{c,elf}` (`c_fa917fab16cf17e4`), `scripts/gs-doctor.sh` |
| `scripts/gs-selfhost-bootstrap.sh` | 5 | `test/native-zero-dependency-audit.test.mjs` (`c_ca188e3d2c37aa33`), `selfhost-pure-gs/bin/gs.elf` (`gs_cli.c:372`), `scripts/gs`, `scripts/gs-doctor.sh` |
| `scripts/build-pure-gs.sh` | 20 | `scripts/zero-libc-generators/gs_verify_hooks_and_scripts.{c,elf}` & `build_and_test.sh` (`c_fa917fab16cf17e4`), `.githooks/pre-commit`, `.github/workflows/pure-gs-revolution.yml`, `scripts/gs-doctor.sh`, `scripts/verify-pure-gs-revolution.sh` |

## Remaining Zero-Code-Caller Scripts (`4` — Active Sibling Work)

`gs-build-cli.sh` (272 LOC) is called by `gs-cli-sweep-check.sh` (191 LOC). All 4 remaining scripts without git-tracked code callers are active sibling scripts:

| Script | LOC | State | Why Retained |
|---|---:|---|---|
| `scripts/gs-cli-sweep-check.sh` | 191 | active | Active Pillar 2 bulk parity driver (`f81e8930`) |
| `scripts/gs-build-cli.sh` | 272 | active | Called by `gs-cli-sweep-check.sh` |
| `scripts/test-gs-patch-replay-rollback.sh` | 89 | active | Active E2E replay rollback test |
| `scripts/test-gs-patch-law-rollback.sh` | 52 | active | Active Pillar 5 `--law` rollback E2E test (`2cfe41a5`) |

## Pure-GS Zero-Libc Gates (`selfhost-pure-gs/gates/sh-retired/`)

- `sh_retirement_gate.elf`: ratchets `(total_sh <= 65, zero_caller <= 4, thin_shims <= 3, retirable_now == 0)` (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`).
- `symbol_edit_rebuild_gate.elf` (`3,859 B`, `sha256=2a78d91d9affa61bacefea28d51ef8444be2e8b3f0ede423f47054c25272217b`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`): enforces `query -> patch -> rebuild -> hash/run parity` contract replacing `scripts/test-symbol-edit-rebuild.sh`.
- `check_std_semantic_index_gate.elf` (`3,875 B`, `sha256=3d0d97bbd5641df9b85a799b718ab446aca82bdf80fc7c55402cb472a6c44d90`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`): absorbs `scripts/check-std-semantic-index.sh` (`46 LOC`; live callers `.github/workflows/ci.yml`, `scripts/gs-verify-all.sh`).
- `verify_zero_deps_gate.elf` (`3,363 B`, `sha256=070f6ad4a5a9db597d9d008d1ef4f78e5451955a9ea78d72df67b7e8870bd5cb`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`): absorbs `scripts/verify-zero-deps.sh` (`42 LOC`; live callers `scripts/gs`, `scripts/gs-doctor.sh`, `selfhost-pure-gs/bin/gs.elf`).
- `verify_visual_zero_libc_gate.elf` (`2,675 B`, `sha256=9481fe949088ee4a63f06f5e2f996f11a69d8324c0d0defb4764928d686d6094`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`): absorbs `scripts/verify-visual-zero-libc.sh` (`33 LOC`; live callers `integration/zero-node-doctor-gs/*`, `scripts/zero-libc-generators/*`).
- `SH_RETIRED_GATES_PARITY=12/12 PASS` + `SH_CHECK_GATES_PARITY=17/17 PASS` (`29/29 PASS`), `selfhost-pure-gs/gates/sh-retired/SHA256SUMS` -> `10/10 OK`.

## Verification

- `GS_ZERO_LIBC_SEC_GATE=PASS files=399 violations=0 sock_fail=0 wx_fail=0 openat_fail=0 o_nofollow=0400000 env=empty`
- `sha256sum -c selfhost-pure-gs/provenance/RECEIPTS_SHA256SUMS` -> **9/9 OK**
- Live `scripts/*.sh`: **`68 -> 66`** (`2` deleted, `91 LOC` eliminated). Zero `.sh` modified/patched, zero new `.c` files, zero `.bak*`/`.mcpbackup*` clutter.

## Batch 7 (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH7`)
- #29 `seal-native-runtime.sh` (`79 LOC`, 2 refs) -> `scripts/pure-gs/gs_seal_native_runtime.elf` (`62,605 B`, `sha256=06e0dc5b2e0f`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, full argv forwarding)
- #30 `gs-rebuild-kernels.sh` (`142 LOC`, 2 refs) -> `scripts/pure-gs/gs_rebuild_kernels.elf` (`141,869 B`, `sha256=1f927d21e9fe`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, full argv forwarding)
- #31 `gs-zero-node-doctor.sh` (`5 LOC`, 1 ref) -> `scripts/pure-gs/gs_zero_node_doctor.elf` (`7,661 B`, `sha256=bba2c2c98f5a`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, direct `sys_execve`)
- #32 `gs-new-service.sh` (`78 LOC`, 2 refs) -> `scripts/pure-gs/gs_new_service.elf` (`68,749 B`, `sha256=2db355e27a9a`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, full argv forwarding)
- Total Batch 7: `SCRIPTS_SH_COUNT`: `44 -> 40` (`-304 LOC`), `SHA256SUMS`: `90 -> 98 OK`.

## Batch 8 (`DE3-GS-CODE-SCRIPTS-SH-BULK-RETIRE-BATCH8`)
- #33 `gs-verify-all.sh` (`47 LOC`, 1 ref) -> `scripts/pure-gs/gs_verify_all.elf` (`52,733 B`, `sha256=8937cb1d8e8e`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, full argv forwarding)
- #34 `gs-query.sh` (`100 LOC`, 1 ref) -> `scripts/pure-gs/gs_query.elf` (`62,077 B`, `sha256=c4129725d342`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, full argv forwarding)
- #35 `gs-impact.sh` (`102 LOC`, 2 refs) -> `scripts/pure-gs/gs_impact_cli.elf` (`77,629 B`, `sha256=e762b8670304`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, self-exec fixed)
- #36 `gs-patch.sh` (`148 LOC`, 2 refs incl. pre-commit) -> `scripts/pure-gs/gs_patch.elf` (`112,093 B`, `sha256=25bdc5eb462e`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, full argv forwarding)
- Total Batch 8: `SCRIPTS_SH_COUNT`: `40 -> 36` (`-397 LOC`), `SHA256SUMS`: `98 -> 106 OK`.
| 37 | `scripts/gs-semantic-diff.sh` (65 LOC) | `scripts/pure-gs/gs_semantic_diff.elf` (66,605 B, `89db2463e593`) | Batch 9 (`DET=true`, `env -i PATH=""`) |
| 38 | `scripts/gs-record-lower.sh` (82 LOC) | `scripts/pure-gs/gs_record_lower_cli.elf` (52,173 B, `8f6c038f7d88`) | Batch 9 (`DET=true`, `env -i PATH=""`) |
| 39 | `scripts/gs-semantic-export.sh` (86 LOC) | `scripts/pure-gs/gs_semantic_export.elf` (71,581 B, `9a85ee78a1be`) | Batch 9 (`DET=true`, `env -i PATH=""`) |
| 40 | `scripts/gs-topology-prove.sh` (112 LOC) | `scripts/pure-gs/gs_topology_prove.elf` (105,613 B, `2bf5cb088076`) | Batch 9 (`DET=true`, `env -i PATH=""`) |
| 41 | `scripts/gs-semantic-suite.sh` (114 LOC) | `scripts/pure-gs/gs_semantic_suite.elf` (105,165 B, `18deb63db142`) | Batch 9 (`DET=true`, `env -i PATH=""`) |
| 42 | `scripts/gs-trace-replay.sh` (118 LOC) | `scripts/pure-gs/gs_trace_replay.elf` (85,069 B, `efe1cdd5a66b`) | Batch 9 (`DET=true`, `env -i PATH=""`) |
| 43 | `scripts/gs-xray.sh` (101 LOC) | `scripts/pure-gs/gs_xray_cli.elf` (66,189 B, `456017d17ecb`) | Batch 10 (`DET=true`, `env -i PATH=""`) |
| 44 | `scripts/gs-semantic-lower.sh` (102 LOC) | `scripts/pure-gs/gs_semantic_lower_cli.elf` (83,533 B, `7f823b15bef3`) | Batch 10 (`DET=true`, `env -i PATH=""`) |
| 45 | `scripts/gs-effect-bpf.sh` (105 LOC) | `scripts/pure-gs/gs_effect_bpf_cli.elf` (76,925 B, `d871e69b0caa`) | Batch 10 (`DET=true`, `env -i PATH=""`) |
| 46 | `scripts/gs-law-check.sh` (173 LOC) | `scripts/pure-gs/gs_law_check_cli.elf` (117,933 B, `55fe45628364`) | Batch 10 (`DET=true`, `env -i PATH=""`) |
| 47 | `scripts/gs-replay.sh` (181 LOC) | `scripts/pure-gs/gs_replay_cli.elf` (133,853 B, `129ae9cce4f4`) | Batch 10 (`DET=true`, `env -i PATH=""`) |
| 48 | `scripts/gs-law-verify.sh` (218 LOC) | `scripts/pure-gs/gs_law_verify.elf` (174,989 B, `36a9ceecc31d`) | Batch 10 (`DET=true`, `env -i PATH=""`) |
| 49 | `scripts/gs-build-cli.sh` (278 LOC) | `scripts/pure-gs/gs_build_cli.elf` (218,941 B, `3e12cd28ed7a`) | Batch 11 (`DET=true`, `env -i PATH=""`) |
| 50 | `scripts/verify-std-imports.sh` (289 LOC) | `scripts/pure-gs/gs_verify_std_imports.elf` (249,789 B, `93e07a77ca6d`) | Batch 11 (`DET=true`, `env -i PATH=""`) |
| 51 | `scripts/gs-machine-prove.sh` (300 LOC) | `scripts/pure-gs/gs_machine_prove.elf` (197,373 B, `fa40b6ea4798`) | Batch 11 (`DET=true`, `env -i PATH=""`) |
| 52 | `scripts/gs-cap-bpf-gen.sh` (341 LOC) | `scripts/pure-gs/gs_cap_bpf_gen.elf` (248,605 B, `00d2313f0b28`) | Batch 11 (`DET=true`, `env -i PATH=""`) |
| 53 | `scripts/gs-map.sh` (397 LOC) | `scripts/pure-gs/gs_map.elf` (268,797 B, `98682a44d228`) | Batch 11 (`DET=true`, `env -i PATH=""`) |
| 54 | `scripts/gs-build.sh` (220 LOC) | `scripts/pure-gs/gs_build.elf` (187,053 B, `e28eb1a4d6b6`) | Batch 12 (`DET=true`, `env -i PATH=""`, `--list-std` DIFF=0) |
| 55 | `scripts/gs-std-dedup-check.sh` (314 LOC) | `scripts/pure-gs/gs_std_dedup_check.elf` (247,133 B, `8f34dc56b5d2`) | Batch 12 (`DET=true`, `env -i PATH=""`, DIFF=0) |
| 56 | `scripts/gs-incremental-build.sh` (790 LOC) | `scripts/pure-gs/gs_incremental_build.elf` (259,933 B, `7429103d67df`) | Batch 12 (`DET=true`, `env -i PATH=""`, lossless gzip+b64) |
