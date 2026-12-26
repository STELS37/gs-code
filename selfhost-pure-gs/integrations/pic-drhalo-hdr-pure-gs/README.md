# pic-drhalo-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc Dr. Halo (`.cut`) 6-byte image header and scanline RLE framing validator (`BL-051`).

## Scope
- Strict linear `s:ints` implementation (no recursion, no nested `iterate`, no multi-use linear bindings, no signed `i32` bit-31 shifts, no `record` keyword).
- 6-byte header validation: `buf_len >= 6`, LE16 `width` (`1..4096`), LE16 `height` (`1..4096`), LE16 `reserved == 0`.
- Scanline RLE framing walk (`cap <= 32` scanlines): validates LE16 byte-length prefix (`>= 1`), strict buffer bounds (`pos + 2 + line_bytes <= buf_len`), end-of-scanline terminator byte `0x00`, and exact `pos == buf_len` when `height <= 32` (rejects truncation and trailing garbage).
- Self-test gate: `pic_drhalo_hdr_pure_gs_gate.{gs,elf}` (44 tests, summary magic `1129665588` / `0x43555434` `"CUT4"`).

## Reproduce
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/pic-drhalo-hdr-pure-gs/pic_drhalo_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pic-drhalo-hdr-pure-gs/pic_drhalo_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
