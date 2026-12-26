# Pure-GS Zero-Libc X11 Window Dump (`.xwd`) v7 Header Guard

Standalone deterministic Pure-GS (`s:ints`, zero-libc, no recursion, no nested `iterate`) verifier gate for X11 Window Dump v7 100-byte big-endian headers, color table limits, and exact pixel buffer bounds.

## Checks (44/44)
- Header framing: `buf_len >= 100`, BE32 `header_size >= 100` and `<= buf_len`, `file_version == 7`, `pixmap_format` in `{0, 1, 2}`, `1 <= pixmap_depth <= 32`, `byte_order` in `{0, 1}`, `bitmap_bit_order` in `{0, 1}`, `bitmap_unit` in `{8, 16, 32}`, `bitmap_pad` in `{8, 16, 32}`, `bits_per_pixel` in `{1, 4, 8, 16, 24, 32}`.
- Security & anti-bomb guards: high-bit (bit-31) rejection on BE32 fields, `1 <= pixmap_width <= 16384`, `1 <= pixmap_height <= 16384`, `bytes_per_line > 0` and `bytes_per_line * 8 >= pixmap_width * bits_per_pixel`, `ncolors <= 256`, `colormap_entries <= 256`, exact bounds `header_size + ncolors * 12 + bytes_per_line * pixmap_height <= buf_len`.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/xwd-hdr-pure-gs/xwd_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/xwd-hdr-pure-gs/xwd_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
Output layout (`8192` LE `i32`): `vals[0..43]` per-check pass flags, `vals[60] = passed`, `vals[61] = total`.
