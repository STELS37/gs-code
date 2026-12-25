# gs-code Pure-GS Staging Bundle #6

Compiler: `stack101-s3-unblock/gen4` (`--ordinal -1 --regions 1 --scalars 0 --geo 16,0,0 --scalar-result`)
ABI: stdin `u64le(16) + 16 × i32le` (`72 B`) → stdout `i64le` (`8 B`), zero libc, zero division/modulo/bitwise/recursion.

## Cores

| Core | Source Module | ELF Size | ELF SHA-256 | GS Size | GS SHA-256 | Parity | Speedup (cold vs Node.js) |
| --- | --- | ---: | --- | ---: | --- | --- | --- |
| `gs_diagnostics_core` | `src/native-diagnostics.mjs` (`63,739 B`) | `7,156 B` | `7d1f6a6b53d53c6f8287767a91b631295f246646533b4478bad0bb516d09e57d` | `2,414 B` | `e2a383ef5496ad23bc0aca4582e8bfe7c123adf9bd3bfdf56fba547fa1496e0f` | `40/40_PASS` | `20.01×` (`2.415 ms` vs `48.327 ms`) |
| `gs_owned_seq_core` | `src/native-owned-sequence.mjs` (`60,148 B`) | `8,836 B` | `eaf99537137e26c73d86ee905cb5db9ee17cfbebfeaa0ed4c9e6df5c112b8d4b` | `2,153 B` | `dda400c2b46419e2c19ab3743789918ceaa4ef741d8831567cafc6ab5533d509` | `35/35_PASS` | `14.60×` (`2.469 ms` vs `36.054 ms`) |
| `gs_crypto_core` | `src/native-crypto.mjs` (`56,581 B`) | `8,692 B` | `450c0465f4f967c4c892c967aec3690283100e5358bf5695aae00b25b72b1715` | `2,499 B` | `a8764707506d4723ff0e76bedb55b3adf31746403236f785cb7584adef98b365` | `46/46_PASS` | `16.54×` (`2.895 ms` vs `47.898 ms`) |

Total ELF64: `24,684 B` (3/3 static zero-libc, `INTERP=0`, `DYN_SEC=0`, `DET=true`).

## Remaining Host Dependencies

- `src/native-diagnostics.mjs`: `native-lexer.mjs`, `native-language.mjs`, `native-source.mjs`, `native-values.mjs`, `native-semantics.mjs`, `native-proof.mjs`, `native-edit-session.mjs`, `native-pure-repair.mjs`.
- `src/native-owned-sequence.mjs`: `native-language.mjs`, `native-record-buffer.mjs`, `native-append.mjs`, `native-resources.mjs`, `native-storage-lifetime.mjs`, `native-persistent-sequence.mjs`, `native-owned-graph.mjs`, `native-pointwise-graph.mjs`, `native-dense-fusion.mjs`, `generated/native-storage.mjs`.
- `src/native-crypto.mjs`: `generated/native-sha256.mjs` (backed by `src/selfhost/sha256.gs`), `WebAssembly.Memory/Instance`, `node:crypto` (`randomBytes`, `timingSafeEqual`).
