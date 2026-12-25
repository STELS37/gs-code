# Staging Bundle #53 (`cores-bundle-53` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 |
|---|---|---:|---|---:|---|
| `next-155` | `gs_matrix_prefetch_core` | 7,536 B | `a925edc5be3af1b4bac662ef452813f353c85372fbd6b55f320fc3472630b302` | 3,380 B | `ef226c89b43ea7aadc0186e96d66babb693bdffe9863b9b102b56b6e4d5da951` |
| `next-156` | `gs_model_source_core` | 7,680 B | `fa62e4746db7a60d8ece486d2f1438e55346fd7101e8ca09e3ed3430183d1bad` | 3,557 B | `9dced25076c9c07f1282a6c5060ee3fb1c700e6e93b4101569676032c50af673` |
| `next-157` | `gs_fragment_impact_core` | 7,712 B | `09b5ca2c7941f0e675bd7e69834f160c268664cc20522fd7306bfc23ffa261bb` | 3,554 B | `4b745d48637662987fbb86e09124770a60669730c30b3d1d3cb09c9772c493c8` |

Totals: `ELF64_BYTES=22928` (3/3), `SRC_BYTES=10491` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
