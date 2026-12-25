# Staging Bundle #49 (`cores-bundle-49` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-143` | `gs_semantics_core` | 8,384 B | `50e9b834ccdda23b124735ea187b59fbcdcf4877dcf399ac0c7088f4b90f194b` | 4,896 B | `86e28610b3f332f3ae7d5e1428d0a078021216e1ea6f0a0fb31173f48c704d49` | 66/66 | 88.72× |
| `next-144` | `gs_tensor_qwen4_qsa_core` | 7,552 B | `01f1d3863a196d543ef3fe7b734f63c724bbc8e5a8d786e52e04d1d86dbd2fa7` | 3,924 B | `be6cb5ff4eba35ed06470a60edb728c55a296df7a0a6cfd0a86982c41efac8b0` | 55/55 | 39.79× |
| `next-145` | `gs_evolution_component_core` | 10,016 B | `09598c0e8b146c7f6c46d92b4ffcfad5c73c4fbb050776d06e69de3a959b0c18` | 4,494 B | `ae48473cd04ff7cd4cdaf7730b45e4d9e87b646596725f68500101e1bcbc18e5` | 74/74 | 86.15× |

Totals: `ELF64_BYTES=25952` (3/3), `SRC_BYTES=13314` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
