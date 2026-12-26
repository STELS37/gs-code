# Pure-GS Zero-Libc ZSoft PCX 128-Byte Header & Palette Guard

Standalone deterministic Pure-GS (`s:ints`, zero-libc, no recursion, no nested `iterate`) verifier gate for ZSoft PCX image headers and trailing 256-color VGA palettes.

## Checks (44/44)
- Header framing: `buf_len >= 128`, `manufacturer == 0x0A`, `version` in `{0, 2, 3, 4, 5}`, `encoding` in `{0, 1}`, `bits_per_pixel` in `{1, 2, 4, 8}`, `x_max >= x_min`, `y_max >= y_min`, `1 <= width <= 16384`, `1 <= height <= 16384`, `reserved1 == 0`, `num_color_planes` in `{1, 3, 4}`, even `bytes_per_line > 0`, `palette_info` in `{0, 1, 2}`.
- Security & payload guards: `bytes_per_line * 8 >= width * bits_per_pixel`, zero filler bytes `[74..127]`, uncompressed payload bounds (`128 + height * planes * bytes_per_line <= buf_len`), and trailing `0x0C` + 768-byte VGA palette check for `version == 5 && bpp == 8 && planes == 1`.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/pcx-hdr-pure-gs/pcx_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pcx-hdr-pure-gs/pcx_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
Output layout (`8192` LE `i32`): `vals[0..43]` per-check pass flags, `vals[60] = passed`, `vals[61] = total`.
