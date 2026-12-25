# Staging Bundle #43 (`cores-bundle-43` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-124` | `gs_journal_index_core` | 8,016 B | `ab0650eb93ee7e099cdc6d71cb841475500b152edbc2f35296e0c74cc4096950` | 5,277 B | `2c6166aae025b95919bc97be598f0f26a620f64bea20ebbce1736e04cf2901c4` | 59/59 | 96.33× |
| `next-125` | `gs_physical_address_core` | 7,344 B | `5b7e9f5908b9ae83ed1608a6190c1d3056d8c0c1dcff91168a58af09c322eb13` | 4,177 B | `3279f9a114bf62d2497ba3e7962a26327ba56c89bcdea1a7030003792977f953` | 58/58 | 9.60× |
| `next-126` | `gs_evolution_friction_core` | 9,152 B | `8bac5b4e0a5b6aaa1edd649ba5f12a9b2eaa5ab0cf8ac6f6c8aa8f5150c2a4ed` | 5,310 B | `22fd08f8cb6f836525e8df91d35bb2c1161fb6f19fd14e59299f40fe4e64c07b` | 75/75 | 55.66× |

Totals: `ELF64_BYTES=24512` (3/3), `SRC_BYTES=14764` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
