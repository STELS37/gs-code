# PNG / GIF / WebP Header & Chunk Security Guard (Pure-GS zero-libc)

Standalone deterministic Pure-GS zero-libc verifier (`png_gif_webp_pure_gs_gate.{gs,elf}`) with strict linear `s:ints` and zero edits to `std/`.

## Coverage (44 checks)
- **PNG (ISO/IEC 15948, 20 checks)**: exact 8-byte signature `89 50 4E 47 0D 0A 1A 0A`, first chunk `IHDR` (`len=13`), real IEEE CRC-32 (`0xEDB88320`, split 16-bit arithmetic without bit-31 shifts), valid `bit_depth`/`color_type` combinations, dimension bounds (`1..16384`), pixel-bomb cap (`<= 67,108,864`), compression/filter/interlace checks, unknown critical chunk rejection (allowlist `IHDR`/`PLTE`/`IDAT`/`IEND`), ancillary chunk passthrough, trailing `IEND` (`len=0`).
- **GIF87a / GIF89a (12 checks)**: exact signature, logical screen descriptor bounds (`1..16384`), pixel-bomb cap, optional GCT length bounds, image descriptor/sub-block framing, mandatory trailer `0x3B`.
- **WebP / RIFF (12 checks)**: `RIFF`/`WEBP` FourCC and size match, `VP8 `/`VP8L`/`VP8X` chunk allowlist and bounds, even pad byte alignment, `VP8 ` keyframe start code `9D 01 2A`, `VP8L` `0x2F` signature, `VP8X` 24-bit dimension caps.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/png-gif-webp-pure-gs/png_gif_webp_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/png-gif-webp-pure-gs/png_gif_webp_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
