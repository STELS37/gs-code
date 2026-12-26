# tga-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for Truevision TGA v1/v2 image headers, optional footers, and payload bounds.

## Enforced Guards
- Header (18 B): `color_map_type` in `{0, 1}`, `image_type` allowlist `{0, 1, 2, 3, 9, 10, 11}`, zero color-map fields when `color_map_type == 0`, `color_map_entry_size` in `{15, 16, 24, 32}` when `color_map_type == 1`, `1 <= width, height <= 16384`, `pixel_depth` in `{8, 15, 16, 24, 32}`.
- Descriptor & Payload: reserved bits `0xC0 == 0`, `alpha_bits` (`0x0F`) consistent with `pixel_depth`, exact uncompressed pixel bounds (`18 + id_len + cmap_bytes + w*h*bpp <= data_end`), non-empty RLE payload.
- Optional v2 Footer (26 B): exact `"TRUEVISION-XFILE.\0"` signature with bounds-checked `ext_offset` and `dev_offset`.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/tga-hdr-pure-gs/tga_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/tga-hdr-pure-gs/tga_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
44/44 checks pass under `env -i PATH=""` with 2-run SHA-256 parity.
