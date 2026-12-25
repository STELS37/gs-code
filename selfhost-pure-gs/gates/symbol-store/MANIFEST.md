# symbol-store — MANIFEST

**Task:** `GSR-SYMBOL-LEVEL-SEMANTIC-STORE` (Phase 1 & Phase 2)
**Host:** `de3`
**Path:** `selfhost-pure-gs/gates/symbol-store/`

## Phase 1: `gs_symbol_query_core.elf` (Pure-GS zero-libc)

| Field | Value |
|---|---|
| Binary | `gs_symbol_query_core.elf` |
| Size | `60,717` bytes |
| SHA-256 (ELF) | `c7ad13ab3a52dbd5052cac4d5a50d3a0e006b862889b60841ba11520a0bbae38` |
| Source | `gs_symbol_query_core_pure.gs` (`28,895` B; C `gs_symbol_query_core.c` `-8,149` B retired) |
| Deterministic Build | `DET=true` (`build1.elf == build2.elf`, `gs_driver_p3.elf --det-compile`) |
| Linkage | `INTERP=0 DYN_SEC=0 NEEDED=0` (pure-GS static zero-libc ELF64) |
| Parity | `SYMBOL_QUERY_PARITY ok=18 fail=0 total=18` (`env -i PATH=""`, byte-exact stdout/stderr/rc vs retired C baseline) |
| Symlink Hardening | `O_NOFOLLOW` (`rc=4`) |

- `myvpn/main.gs` (`32,772 B`): `mvpn_v326_hi33` → `362 B` (`98%` saved), `mvpn_unified_migration_v326_decide` → `6,465 B` (`80%` saved)
- `greenchat/main.gs` (`258,489 B`): `gc26_metric_ok` → `311 B` (`99%` saved), `gc26_unified_core_step` → `3,471 B` (`98%` saved)
- Fail-closed negatives: `argc0=2`, `missing_file=3`, `symlink=4`, `missing_sym=5`, `badcmd=2`

## Phase 2: `gs_symbol_patch_core.elf`

| Field | Value |
|---|---|
| Binary | `gs_symbol_patch_core.elf` |
| Size | `18,544` bytes |
| SHA-256 (ELF) | `6a5dfea6a501739522b60403ffb3d2abe23f3687b123a42b97ee6b48c9702794` |
| Source | `gs_symbol_patch_core.c` |
| SHA-256 (src) | `7a2f1de6e96990ba187c6926541b5d5cad07a84cdcb07e69a59ed11d1b8b9808` |
| Deterministic Build | `DET=true` (`build1.elf == build2.elf`) |
| Linkage | `INTERP=0 DYN_SEC=0 NEEDED=0` (freestanding static zero-libc ELF64) |
| Runtime Links | `gs_rt_fs.o`, `gs_rt_proc.o`, `gs_rt_crypto.o`, `gs_rt_arena.o` |
| Symlink Hardening | `lstat` + `O_NOFOLLOW` (`rc=4`) on target and replacement |
| Optimistic Lock | Constant-time 64-hex `expected_file_sha256` check (`rc=9` on mismatch) |
| Atomic Commit | Sibling `.tmp.<pid>` with `O_CREAT|O_EXCL|O_NOFOLLOW`, `fsync`, atomic `rename` |

### Verification (Temp Copies of `myvpn/main.gs`, Live File Untouched)

- `POS1_RC=0`: `mvpn_v326_dpd_s` same-sig patch (`old_bytes=32772`, `new_bytes=32772`, 1-line diff, `affected_callers=["mvpn_unified_migration_v326_decide"]`, `new_file_sha256=8e873403827dedaa4f0972a03fecd3862d7a2d9f53223cb62b87d06028f58e7c`, zero leftover `.tmp.*`).
- `POS2_RC=0`: `mvpn_v326_dpd_s` sig-change with `--allow-sig-change` (`signature_changed=true`, `old_bytes=32772`, `new_bytes=32732`, `new_file_sha256=23030eb4a495a50e888ada39a18c23b5541be434bb7fde5297b037e3b0831b5a`).
- Fail-closed negatives (`11/11 PASS`): `argc0=2`, `badcmd=2`, `badsha=2`, `mismatch=9`, `missing_file=3`, `sym_target=4`, `sym_repl=4`, `missing_sym=5`, `wrong_sym=7`, `garbage=7`, `sig_refused=10`.
