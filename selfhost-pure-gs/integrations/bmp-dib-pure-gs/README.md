# bmp-dib-pure-gs

Standalone deterministic Pure-GS zero-libc BMP / DIB framing & anti-image-bomb security verifier gate (`BL-051`).

## Coverage
- **14-byte `BM` file header:** exact `"BM"` (`0x42 0x4D`), exact `file_size == buf_len`, `reserved1 == 0 && reserved2 == 0`, `pixel_data_offset >= 14 + dib_size && < buf_len`.
- **DIB headers:** allowlist `12` (`BITMAPCOREHEADER`), `40` (`BITMAPINFOHEADER`), `108` (`BITMAPV4HEADER`), `124` (`BITMAPV5HEADER`).
- **Format & anti-bomb guards:** `planes == 1`, `bpp` allowlist (`1, 4, 8, 16, 24, 32`), `compression` allowlist (`0` BI_RGB, `3` BI_BITFIELDS with 16/32bpp & mask-bounds checks), `1 <= width <= 16384`, `1 <= abs(height) <= 16384` (top-down negative height supported without bit-31 shifts; `INT32_MIN` & negative width rejected), exact 4-byte padded row stride, overflow-safe `pixel_data_offset + stride * abs(height) <= buf_len`, `image_size` consistency.

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/bmp-dib-pure-gs/bmp_dib_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/bmp-dib-pure-gs/bmp_dib_pure_gs_gate.elf \
  --regions 1 --scalars 0 --region-result --geo 8192,0,0
sha256sum -c selfhost-pure-gs/integrations/bmp-dib-pure-gs/SHA256SUMS
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes, summary `<8i` at byte offset `31744` (`magic = 1112363076` / `0x424D5044` `"BMPD"`), 42 per-check flags at word indices `7944..7985`.
