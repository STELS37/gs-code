# Staging Bundle #34 (`cores-bundle-34` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-97` | `gs_state_journal_core` | 8,288 B | `1806e4e942ee92be0d89c105060b77d5556f38adf8eb83d2180b93d1c8f4af81` | 4,883 B | `40c0096744ac554d463622272680d3cc76a8f3626012a9f4594377b41a3ead94` | 50/50 | 90.92× |
| `next-98` | `gs_presentation_core` | 7,520 B | `fd1d7b0bc99cd3819789d5c6799206c0b7f2d9c5d2218705fa2a0b8046b6f4c0` | 4,545 B | `6d0afc718f5ec9d9f9613853f2326614279c463ee1884adace57001586b6a088` | 66/66 | 39.09× |
| `next-99` | `gs_source_context_linux_core` | 7,600 B | `e66e398e7359b396a9fa9616c7cdc96f0be5cf99239ef3c5b236c13e706981b0` | 3,955 B | `7fc13b8d0e0bb7055b76413f8a2ec9bf8e0ce87839f5fe967717f654e80956ec` | 38/38 | 107.13× |

Totals: `ELF64_BYTES=23408` (3/3), `SRC_BYTES=13383` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
