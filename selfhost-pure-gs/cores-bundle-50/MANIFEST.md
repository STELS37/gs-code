# Staging Bundle #50 (`cores-bundle-50` candidate)

Compiler: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `env -i PATH=""`, `--ordinal -1 --regions 0 --scalars 16`).
All binaries are deterministic (`DET=true`), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`.

| Stage | Core | ELF64 Size | ELF64 SHA-256 | `.gs` Size | `.gs` SHA-256 | Parity | Speedup vs `node` |
|---|---|---:|---|---:|---|---|---|
| `next-146` | `gs_language_budget_core` | 7,040 B | `77834abfaab349cb7af99145170badc407f6a375c6c4b63d81a7392237657942` | 4,098 B | `7f925f5ed2e0aa96cdbec62f44a07938dfb8f215c86cef007c215bf03d53d9d5` | 37/37 | 33.51× |
| `next-147` | `gs_collaboration_core` | 9,248 B | `082fdbb72ff7d9c3238c7511f0a1236e9b017a8350a20d7564623c11d5d2de2e` | 4,729 B | `b60129fc9b5fccc5f17d84d69027ce56b5ec0563fe68ba34bab3f024f1bf0a61` | 75/75 | 64.25× |
| `next-148` | `gs_recurrence_core` | 7,024 B | `e14cabf1b4af78abf73c2dce5a0c5310103aad9f6a834bdcf8d37496e275f681` | 2,847 B | `893e6db475b826845a37187afebc1e2ff38b040c633944140067eb3d5087ca3d` | 64/64 | 52.55× |

Totals: `ELF64_BYTES=23312` (3/3), `SRC_BYTES=11674` (3/3).
Hygiene: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
