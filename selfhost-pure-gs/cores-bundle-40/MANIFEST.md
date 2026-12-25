# Staging Bundle #40 (`cores-bundle-40` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-115` | `gs_constructive_difference_core` | 6,512 B | `e2aa5610135df827207f62bfe32438bae9c59e31c0860367bf66118ad30c47f1` | 4,230 B | `7430917d732fc108d98492cdbd47e105b236f7f41d95449421aa0339fc8ef23b` | 47/47 | 95.89× |
| `next-116` | `gs_store_core` | 7,216 B | `3369094da85c5c133360bdc6b2b21bc266e52404d3b04de756e975c182f5dec2` | 3,526 B | `796b5fba88d55601bb14f346f13110a89468f2041d7c40f445eafa8ad3ea07f8` | 49/49 | 81.22× |
| `next-117` | `gs_arithmetic_cost_core` | 8,320 B | `60e6800087fa34b3c3f444e0a489b4673409b2f000e8bc11e60f7491810ef7df` | 4,879 B | `e8fd0de2622f0c7d7c78ceceeb23ab23193777b2d6ec33f4c2f3cb38dd1d72b7` | 80/80 | 78.68× |

Totals: `ELF64_BYTES=22048` (3/3), `SRC_BYTES=12635` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
