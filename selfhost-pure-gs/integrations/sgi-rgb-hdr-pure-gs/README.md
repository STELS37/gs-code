# sgi-rgb-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for SGI IRIS RGB (`.sgi`/`.rgb`/`.bw`) 512-byte headers and RLE row offset/length tables.

## Enforced Guards
- Header (512 B, big-endian): magic `0x01DA`, `storage` in `{0, 1}`, `bpc` in `{1, 2}`, `dimension` in `{1, 2, 3}`, `1 <= xsize, ysize <= 16384`, `zsize == 1` for dim 1/2 and `1..4` for dim 3.
- Metadata: `pixmin <= pixmax <= (bpc == 1 ? 255 : 65535)`, `colormap` in `{0, 1, 2, 3}`, NUL-terminated printable ASCII `imagename` (bytes `24..103`), zero `dummy` (`20..23`) and `dummy2` (`108..511`).
- Payload Bounds: overflow-safe verbatim check (`xsize * ysize <= (buf_len - 512) / (zsize * bpc)`), RLE table bounds (`512 + 8 * ysize * zsize <= buf_len`) and per-entry `(start, length)` bounds inside file.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sgi-rgb-hdr-pure-gs/sgi_rgb_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sgi-rgb-hdr-pure-gs/sgi_rgb_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
44/44 checks pass under `env -i PATH=""` with 2-run SHA-256 parity.
