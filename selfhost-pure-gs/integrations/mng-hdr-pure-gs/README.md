# mng-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for MNG (Multiple-image Network Graphics) containers.

## Checks
- Strict linear `s:ints` (no recursion, no nested `iterate`, no bit-31 signed shifts, no `record` keyword).
- MNG framing: exact 8-byte signature `8A 4D 4E 47 0D 0A 1A 0A`, chunk types strictly 4 ASCII letters `[A-Za-z]`, exact `12 + length` stride, chunk count cap `<= 32`, exact buffer consumption (reject truncation, overflow, and trailing garbage).
- MHDR / MEND guards: mandatory first unique `"MHDR"` (`length == 28`, `1 <= frame_width <= 16384`, `1 <= frame_height <= 16384`, `ticks_per_second <= 1000`, `nominal_layer_count <= 4096`, `nominal_frame_count <= 4096`), mandatory last `"MEND"` (`length == 0`), reject chunks or trailing bytes after `"MEND"`.

## Verification
- Build: `gs_driver_p3.elf --det-compile mng_hdr_pure_gs_gate.gs mng_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF64: `` bytes, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `zero_libc=1`
- Tests: `42/42 PASS` (12 positive + 30 negative), magic `0x4d4e4731` (`"MNG1"`)
- 2-run SHA-256 parity under `env -i PATH=""`: ``
