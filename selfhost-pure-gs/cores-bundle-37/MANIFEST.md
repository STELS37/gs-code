# Staging Bundle #37 (`cores-bundle-37` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-106` | `gs_machine_schedule_core` | 7,936 B | `1110919e3c7cc64009622d88a7f334816d26bc75370700eb4df16a3551aa12e6` | 3,546 B | `689295e7c394080985d058614b271991dee3851ad138dcd73ec4352dda981e6a` | 54/54 | 24.06× |
| `next-107` | `gs_machine_observation_core` | 6,976 B | `0fbfdff81a15e286727ed01a5a58c2c382c5397e2f39316b8c858eb210e7932a` | 4,079 B | `3b6f6cc62db124808028e123b5d394d247f782a0be12dc19d138254cc5e2a5f4` | 49/49 | 20.23× |
| `next-108` | `gs_tensor_simd_core` | 8,944 B | `e238ab40663536efdf584907e271bdf0524fadf8b062b0a3b83da32887edcc6c` | 4,536 B | `ba8b95e9f9a1acb0f40fa16b73535fca0cc4d0b0a6171d71e3e9c733d97f6a93` | 53/53 | 29.40× |

Totals: `ELF64_BYTES=23856` (3/3), `SRC_BYTES=12161` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
