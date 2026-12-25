# Staging Bundle #47 (`cores-bundle-47` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-136` | `gs_module_index_core` | 8,032 B | `60af4ac8faaa87594c7f76f655189261bfb088af1a34b9908753e15d32163fa7` | 4,295 B | `d9a104ff04b3b4ddf5033fccfb21d01264d5789c79547b24d3b71136510321e9` | 59/59 | 110.10× |
| `next-138` | `gs_linear_certificate_core` | 7,536 B | `91793a648d3aa9b255f3a5ff79ca3c41a6269c1b284f003249758ca8a6982899` | 3,917 B | `394c54688aee076f5654c89facbfc0120eef8f30e2ec611dbec834c3862206ce` | 61/61 | 27.23× |
| `next-139` | `gs_link_core` | 6,400 B | `427b88c5ba20827d16c6f4a72bb96abaad44b5cdbfced0fa65c6c2e85236dc38` | 3,604 B | `7f8bf3962ca3a9288463f120117327416b1333a66908d399207ad698bfb86ed2` | 48/48 | 25.18× |

Totals: `ELF64_BYTES=21968` (3/3), `SRC_BYTES=11816` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
