# pcf-font-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for X11 Portable Compiled Font (`.pcf`) binary headers and TOC entries.

## Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, no bit-31 signed shifts, no `record` keyword).
- PCF header framing: `buf_len >= 8`, exact LE32 magic `0x01 0x66 0x63 0x70` (`0x70636601`), `1 <= table_count <= 16` (anti-bomb), `8 + table_count * 16 <= buf_len`.
- TOC & security guards: single power-of-2 bit table type in `0x0001..0x0100`, no duplicate types, `size > 0`, `offset >= 8 + table_count * 16`, overflow-safe `offset + size <= buf_len`, reject bit-31 sizes/offsets, pairwise non-overlap across all tables.

## Verification
- Build: `gs_driver_p3.elf --det-compile pcf_font_hdr_pure_gs_gate.gs pcf_font_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64: `` bytes, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`
- Tests: `42/42 PASS` (12 positive + 30 negative), magic `0x50434631` (`"PCF1"`)
- 2-run SHA-256 parity under `env -i PATH=""`: ``
