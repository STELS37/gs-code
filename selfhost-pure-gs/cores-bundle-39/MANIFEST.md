# Staging Bundle #39 (`cores-bundle-39` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-112` | `gs_evolution_generalize_core` | 6,560 B | `050e8202e9b69ec88db6ac281b374c210441f9cc3544d8a68a64bc1e6399cea3` | 4,464 B | `dbb04851c6f2f86a92f5b0a9fa321a2963d1a8097189b4feb5b5db028f906cc8` | 51/51 | 12.46× |
| `next-113` | `gs_edit_session_core` | 7,936 B | `b45db457095c39c497c247a5b1eb20ef1d8b0fda3be2b48c553d4d7fba794aa5` | 4,472 B | `931966c12a7e7c598f5d29cf72cc7c8152f052e7d8c0064e641b97264b0a2423` | 64/64 | 62.77× |
| `next-114` | `gs_tensor_wasm_program_core` | 7,952 B | `8977ca60292bcf6b3ffbffe8841182cb4a184a02d70c192fb2844b5e41876a32` | 3,930 B | `e07f75aed301c6a9bf25432033d5388f7133ca0c963183bf44a494f8e74d6a01` | 44/44 | 52.79× |

Totals: `ELF64_BYTES=22448` (3/3), `SRC_BYTES=12866` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
