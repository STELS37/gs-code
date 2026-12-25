# Staging Bundle #52 (`cores-bundle-52` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --bool-mask 0 --scalar-result --scalars 8`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-150` | `gs_type_graph_core` | 8,288 B | `9e2da7465c39aef53e2f6982c150c2afb4ef15e539f5fcd3158dc1ddd09de2f8` | 3,626 B | `fcabdfd47d00b263b06ae04ee37ef077dd06fff422e8b16f1f150f68c3cfaf7e` | 77/77 | 184.02× |
| `next-153` | `gs_fragment_snapshot_core` | 8,336 B | `e440471c2d45269f50e218ebd6bb8260470772202a3dcee57583216ffd0bf012` | 3,758 B | `e4f9082c21984027a08976d6842b3649e31a61fe15344352a1660a7683442ec9` | 68/68 | 136.89× |
| `next-154` | `gs_tensor_calibration_core` | 8,624 B | `e9b8bcf697c47738a0514ef7e2cdfb72f9216744a4ac3dc308d33c1c8290f284` | 4,082 B | `39f3be7adc3ea55a3e5eabf2adebe628b8f06db0a35dfcdd94ff347e2cb7e62b` | 67/67 | 365.16× |

Totals: `ELF64_BYTES=25248` (3/3), `SRC_BYTES=11466` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
