# zlib-deflate-pure-gs

Standalone deterministic Pure-GS zero-libc subsystem implementing:

- **RFC 1951 DEFLATE** encode/decode:
  - Stored blocks (`BTYPE=00`) with `LEN`/`NLEN` complement verification.
  - Fixed Huffman blocks (`BTYPE=01`) with full literal/length (257–285) and distance (0–29) base/extra-bit decoding and LZ77 back-reference bounds/distance guards.
  - Rejection of reserved `BTYPE=11`, truncated bit streams, and non-zero/invalid trailing alignment bits.
- **RFC 1950 zlib** framing:
  - `CMF`/`FLG` header validation (`CM=8`, `CINFO<=7`, `(CMF*256+FLG) % 31 == 0`, reject `FDICT=1`).
  - Real `Adler-32` checksum verification (match/mismatch detection).
- **RFC 1952 gzip** trailer verification:
  - `CRC-32` (IEEE 802.3 polynomial) and `ISIZE` mod 2^32 verification.
  - Strict output-size limit enforcement (decompression/zip-bomb guard).

All functions follow strict linear `s:ints` discipline (no recursion, single-use `ints` bindings, pure `iterate(...)`).

## Artifacts

- `zlib_deflate_pure_gs_gate.gs` — Pure-GS implementation and deterministic 36-check self-test & negative-tamper gate.
- `zlib_deflate_pure_gs_gate.elf` — Deterministic static zero-libc ELF64 binary (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — Integrity manifest for the subsystem files.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/zlib-deflate-pure-gs/zlib_deflate_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/zlib-deflate-pure-gs/zlib_deflate_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Run under `env -i PATH=""` with an `8192`-word (`32768`-byte LE) region input header (`<Q 8192` + zero-filled payload).

## Region ABI (`s[7936..7979]`)

- `s[7936]`: `overall_ok` (`1` = PASS)
- `s[7937]`: `passed` (`36`)
- `s[7938]`: `total` (`36`)
- `s[7939]`: `last_fail` (`0` when all pass)
- `s[7940]`: `deflate_ok` (`1` = PASS)
- `s[7941]`: `wrap_ok` (`1` = PASS)
- `s[7942]`: `abi_ver` (`1`)
- `s[7943]`: `magic` (`1514948930` / `0x5A4C4942`, `"ZLIB"`)
- `s[7944..7979]`: per-check `PASS(1)/FAIL(0)` flags (`1..36`).
