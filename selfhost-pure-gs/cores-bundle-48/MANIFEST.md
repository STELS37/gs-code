# Staging Bundle #48 (`cores-bundle-48` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-140` | `gs_application_demand_core` | 10,272 B | `84a597bd11b1eb5e23cabecf7e6b52ed54ddeb2a3eeacf65d20d65676833a0ae` | 6,390 B | `2928ebf3890c245d2e56ff46fdd6e4ed4a431d7af3ef7cfd323e48e2fcc478ba` | 64/64 | 56.56× |
| `next-141` | `gs_curve_core` | 7,744 B | `29e9c543f74d99f748fbd413d633c3b94e2bd32b58cc6fe0b58b9e4771572c65` | 4,005 B | `478826a8df4bf15e1433b20cd8166ee09f0ff6679d4cf3bc3a508eef8cc96ad9` | 49/49 | 62.30× |
| `next-142` | `gs_relation_reduce_core` | 7,088 B | `7297a81f8c033d5452a08c3bb4da5ea69a13d98699bc9c4e3eec656a4bef4691` | 3,289 B | `076843e23d23b318a9b62ff088c287a7af5eea1b687b148a70397ff0079c82e4` | 52/52 | 73.40× |

Totals: `ELF64_BYTES=25104` (3/3), `SRC_BYTES=13684` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
