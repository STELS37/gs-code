# ktx2-texture-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for Khronos KTX 2.0 Texture Container headers, DFD/KVD/SGD byte ranges, and Level Index.

## Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, no bit-31 signed shifts, no `record` keyword).
- 12-byte identifier: exact `AB 4B 54 58 20 32 30 BB 0D 0A 1A 0A`.
- 80-byte header allowlist & anti-bomb: `typeSize` in `{1, 2, 4, 8}`, `1 <= pixelWidth <= 16384`, `1 <= pixelHeight <= 16384`, `pixelDepth <= 1024`, `faceCount` in `{1, 6}`, `1 <= levelCount <= 16`, `supercompressionScheme` in `{0, 1, 2, 3}`.
- Index & range security guards: `80 + levelCount * 24 <= buf_len`, overflow-safe bounds for `dfd`/`kvd`/`sgd` and every level entry (rejecting high-32 overflow/abuse and offsets before header+index end), and pairwise non-overlap across all DFD/KVD/SGD/level byte ranges.

## Verification
- Build: `gs_driver_p3.elf --det-compile ktx2_texture_hdr_pure_gs_gate.gs ktx2_texture_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64: `` bytes, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`
- Tests: `42/42 PASS` (12 positive + 30 negative), magic `0x4b545832` (`"KTX2"`)
- 2-run SHA-256 parity under `env -i PATH=""`: ``
