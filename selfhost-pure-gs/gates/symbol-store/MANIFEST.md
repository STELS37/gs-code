# gs_symbol_query_core — MANIFEST

**Task:** `GSR-SYMBOL-LEVEL-SEMANTIC-STORE` (Phase 1)
**Host:** `de3`
**Path:** `selfhost-pure-gs/gates/symbol-store/`

## Artifact Metadata

| Field | Value |
|---|---|
| Binary | `gs_symbol_query_core.elf` |
| Size | `13,296` bytes |
| SHA-256 (ELF) | `c662514cc4b50db8239b86ea81ff7b08d89631fb43d0a2cbd2532774f2cdee81` |
| Source | `gs_symbol_query_core.c` |
| SHA-256 (src) | `fee85a16c6dc327e92a7f4c90c05ab0e54fb781547c008078b253d1dcba5292b` |
| Deterministic Build | `DET=true` (`build1.elf == build2.elf`) |
| Linkage | `INTERP=0 DYN_SEC=0 NEEDED=0` (freestanding static zero-libc ELF64) |
| Runtime Links | `gs_rt_fs.o`, `gs_rt_proc.o`, `gs_rt_crypto.o`, `gs_rt_arena.o` |
| Symlink Hardening | `lstat` + `O_NOFOLLOW` (`rc=4`) |

## Verification

- `myvpn/main.gs` (`32,772 B`): `mvpn_v326_hi33` → `362 B` (`98%` saved), `mvpn_unified_migration_v326_decide` → `6,465 B` (`80%` saved)
- `greenchat/main.gs` (`258,489 B`): `gc26_metric_ok` → `311 B` (`99%` saved), `gc26_unified_core_step` → `3,471 B` (`98%` saved)
- Fail-closed negatives: `argc0=2`, `missing_file=3`, `symlink=4`, `missing_sym=5`, `badcmd=2`
