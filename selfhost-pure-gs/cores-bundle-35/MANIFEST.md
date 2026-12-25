# Staging Bundle #35 (`cores-bundle-35` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-100` | `gs_chunk_membership_core` | 9,472 B | `0d8d37cd1b74a574911974de53d28ae96c42c9ad09a042a8502a310b0870cfc4` | 5,560 B | `8bc35cf6cde9d27da40c2cfb50d320728a0bf355d3960cc728e4d3689efe6e09` | 45/45 | 104.46× |
| `next-101` | `gs_physical_cost_core` | 10,704 B | `2c9d57d80def9f6f6f8e99eb364fb711975854c4c05a5219290e80d2db70553c` | 5,347 B | `6197a12722075089a1bec8fd7f7d2388d1fe57d2202ca181f10656a28d1bb371` | 54/54 | 73.59× |
| `next-102` | `gs_relation_residency_core` | 7,872 B | `330fed62cbeb094539183ea4f3b5c396a87d676145c7426ce1ef8c325aa711f4` | 4,372 B | `676c47ff5fd4855202ed6b016bee17279ec1ae2767b84e42119a3ac9fdac5922` | 34/34 | 97.97× |

Totals: `ELF64_BYTES=28048` (3/3), `SRC_BYTES=15279` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
