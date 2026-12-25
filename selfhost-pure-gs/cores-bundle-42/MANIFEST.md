# Staging Bundle #42 (`cores-bundle-42` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-121` | `gs_sequence_demand_delta_lineage_core` | 6,112 B | `97541742f948ba645487ed5133b1e7b636dff06c44fef6396d6de8194079c1ed` | 3,173 B | `840194dd34274bfcc73d3805d771708e861d7256c2557b9686357cd02f7c532f` | 32/32 | 143.38× |
| `next-122` | `gs_tensor_moe_core` | 7,168 B | `20a9a5479803799bee62ed4a7a8ac6b3a762f73cd3f9ec8ea2ec48b02146695c` | 4,195 B | `a187235930cdd035548eec0386504290dd5da433ddb4b97ed5baab87d9e4e39b` | 61/61 | 105.30× |
| `next-123` | `gs_viewport_core` | 7,808 B | `1f5d96fb8ef725a929c026c4e2b748e383a36d598d030f817138a2c4039341b4` | 3,720 B | `44a21d93729321ea99a15c1f9266614195bd8610da19e645594c74cfcfa32449` | 44/44 | 32.20× |

Totals: `ELF64_BYTES=21088` (3/3), `SRC_BYTES=11088` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
