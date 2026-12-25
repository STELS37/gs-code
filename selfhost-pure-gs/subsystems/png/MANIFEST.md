# Pure-GS Subsystem: `png` (`src/stdlib/compression.gs` + `src/stdlib/png.gs` + `src/stdlib/png-decode.gs`)

- **Sources**: unmodified `src/stdlib/compression.gs` (`28,393 B`, 122 fns), `src/stdlib/png.gs` (`3,730 B`, 17 fns), `src/stdlib/png-decode.gs` (`16,884 B`, 56 fns)
- **Covers Gap Matrix Block**: `native-png-decode.mjs` (`95,647 B`) + `native-png.mjs` (`32,789 B`) = `128,436 B` (27.5% of remaining uncovered bytes, zero `node:*`, zero `BigInt`)
- **Runtime Hardening**: standalone zero-libc ELF64 (`gs-code/native-linux-regions-v1`), `seccomp-bpf` (`read`, `mmap`, `write`, `exit` only), `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, executed under `env -i PATH=""`
- **Determinism**: `DET=true` verified via `selfhost-pure-gs/bin/gs_launcher_p2.elf` double-build (`cmp` bit-identical for `png_encode` from `compression.gs + png.gs`, `--ordinal 138 --regions 2 --scalars 2 --geo 65536,65536,0 --region-result --zero-owned`)

## Binaries (`bin/`, `SHA256SUMS` 6/6 OK)

| Binary | Entrypoint | Size | SHA-256 | ABI (`regions`, `scalars`, `out`) |
|---|---|---:|---|---|
| `bin/png_encode.elf` | `png_encode` | `61,794 B` | `ace1f7ef3984cb5667f4725cc48f8d68820e2f4ec3c1da917278019efb798b80` | `(s, rgba)`, `(width, height)` -> raw PNG bytes |
| `bin/pngd_inspect.elf` | `pngd_inspect` | `46,007 B` | `0e43734ae091e46a977008cfb2702e568b74a888d638f1016a664bb63a0191d9` | `(s, b)`, `(n)` -> `ints` header/meta |
| `bin/pngd_extract.elf` | `pngd_extract` | `46,007 B` | `120e0e777714382af339c4f17f65c95bcaf01be0178aa42f3a7a678083bb7391` | `(s, b)`, `(n)` -> `ints` meta + IDAT zlib stream |
| `bin/pngd_plan.elf` | `pngd_plan` | `15,536 B` | `0e0380d2de7525a22d73349ff1fc61db140fffcb6ee28193c02aca9c84747ac6` | `(s, meta)`, `(outputDepth)` -> `ints` sizing plan |
| `bin/compression_transform.elf` | `compression_transform` | `126,098 B` | `266c5a1726e8582050047e8140fb4297a0b1440d2f397b2266e8fab3935e9a32` | `(s, b)`, `(n, op, fmt)` -> raw bytes (`op=0` inflate, `1` store, `2` deflate, `fmt=1` zlib) |
| `bin/pngd_finish.elf` | `pngd_finish` | `51,410 B` | `1b1d1db730f82cfe0025aae02c0dbda0c128068b824f160f52dd7f1bfb868f13` | `(s, meta, inflated)`, `(outputDepth)` -> raw RGBA bytes |

## Verification (`env -i PATH=""`, 100% Bit-Exact)

- **Full Encode -> CRC-32 -> Zlib -> Inspect -> Extract -> Plan -> Inflate -> Finish Round-Trip**:
  - `1x1 solid` (`70 B` PNG, `enc=0.6ms`, `dec=2.5ms`): BIT-EXACT
  - `2x2 grad` (`82 B` PNG, `enc=0.6ms`, `dec=1.8ms`): BIT-EXACT
  - `8x8 grad` (`332 B` PNG, `enc=0.5ms`, `dec=14.4ms`): BIT-EXACT
  - `16x16 checker` (`175 B` PNG, `enc=0.5ms`, `dec=3.9ms`): BIT-EXACT
  - `32x32 noise` (`4,196 B` PNG, `enc=0.7ms`, `dec=9.1ms`): BIT-EXACT
  - `64x32 grad` (`8,292 B` PNG, `enc=1.4ms`, `dec=5.0ms`): BIT-EXACT
- **Average latency**: `enc_avg=0.7ms`, `dec_avg=6.1ms`
- **Negative guards**: truncated PNG rejected (`status=5`), corrupted CRC-32 rejected (`status=2`)
- **Zlib deflate/inflate round-trip**: `976 B -> 77 B (0.5ms) -> 976 B (9.8ms)`, BIT-EXACT
- **Hygiene**: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, `SHA256SUMS 6/6 OK`
